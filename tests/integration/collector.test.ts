import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { collectRound } from '../../src/collector.ts';
import {
  ExtractionError,
  type ExtractionResult,
  type PriceExtractor,
  type Product,
} from '../../src/domain/index.ts';
import { type Notify, type NtfyMessage } from '../../src/notifications/ntfy.ts';
import type {
  CollectorRepository,
  NewCollectionError,
  NewPrice,
} from '../../src/storage/repository.ts';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const NOW_ISO = '2026-12-01T12:00:00.000Z';

const silentNotify: Notify = async () => undefined;

function recordingNotify(failWith?: Error) {
  const messages: NtfyMessage[] = [];
  const notify: Notify = async (message) => {
    if (failWith) throw failWith;
    messages.push(message);
  };
  return { notify, messages };
}

function product(id: string): Product {
  return {
    id,
    userId: 'user-1',
    url: `https://www.kabum.com.br/produto/${id}`,
    store: 'kabum',
    targetPriceCents: 150000,
    title: null,
    active: true,
    lastAlertedAt: null,
    lastAlertedPriceCents: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  };
}

class FakeRepository implements CollectorRepository {
  products: Product[];
  prices: NewPrice[] = [];
  titles: { productId: string; title: string }[] = [];
  alerts: { productId: string; priceCents: number; at: string }[] = [];
  errors: NewCollectionError[] = [];
  recordErrorFails = false;

  constructor(products: Product[]) {
    this.products = products;
  }

  async listActiveProducts(): Promise<Product[]> {
    return this.products;
  }

  async insertPrice(price: NewPrice): Promise<void> {
    this.prices.push(price);
  }

  async updateProductTitle(productId: string, title: string): Promise<void> {
    this.titles.push({ productId, title });
  }

  // Mirrors the database: the next round reads the updated alert state.
  async markAlerted(
    productId: string,
    priceCents: number,
    at: string,
  ): Promise<void> {
    this.alerts.push({ productId, priceCents, at });
    const product = this.products.find((p) => p.id === productId);
    if (product) {
      product.lastAlertedAt = at;
      product.lastAlertedPriceCents = priceCents;
    }
  }

  async insertCollectionError(error: NewCollectionError): Promise<void> {
    if (this.recordErrorFails) {
      throw new Error('collection_errors unavailable');
    }
    this.errors.push(error);
  }
}

function fakeKabumExtractor(
  outcomes: Record<string, ExtractionResult | Error>,
): PriceExtractor {
  return {
    store: 'kabum',
    async extract(url: string): Promise<ExtractionResult> {
      const outcome = outcomes[url];
      if (!outcome) {
        throw new Error(`unexpected url in fake: ${url}`);
      }
      if (outcome instanceof Error) {
        throw outcome;
      }
      return outcome;
    },
  };
}

describe('collectRound (US-03)', () => {
  it('records valid prices and isolates a failing extractor', async () => {
    const a = product('a');
    const b = product('b');
    const c = product('c');
    const repo = new FakeRepository([a, b, c]);
    const logs: Record<string, unknown>[] = [];
    const extractor = fakeKabumExtractor({
      [a.url]: { priceCents: 199900, title: 'Produto A', available: true },
      [b.url]: new ExtractionError(
        'BLOCKED',
        `Kabum returned HTTP 403: ${b.url}`,
        { store: 'kabum', url: b.url },
      ),
      [c.url]: { priceCents: 0, title: 'Produto C', available: false },
    });

    const summary = await collectRound({
      repo,
      extractors: [extractor],
      notify: silentNotify,
      now: () => NOW,
      log: (entry) => logs.push(entry),
    });

    assert.deepEqual(summary, { ok: 2, failed: 1 });
    assert.deepEqual(repo.prices, [
      {
        productId: 'a',
        priceCents: 199900,
        available: true,
        collectedAt: '2026-12-01T12:00:00.000Z',
      },
      {
        productId: 'c',
        priceCents: 0,
        available: false,
        collectedAt: '2026-12-01T12:00:00.000Z',
      },
    ]);
    assert.deepEqual(repo.titles, [
      { productId: 'a', title: 'Produto A' },
      { productId: 'c', title: 'Produto C' },
    ]);
    assert.equal(repo.errors.length, 1);
    assert.equal(repo.errors[0]?.productId, 'b');
    assert.equal(repo.errors[0]?.store, 'kabum');
    assert.equal(repo.errors[0]?.errorType, 'BLOCKED');
    assert.deepEqual(
      logs.map((entry) => entry.event),
      ['collected', 'failed', 'collected'],
    );
  });

  it('records a non-extraction error as UNEXPECTED and keeps going', async () => {
    const a = product('a');
    const b = product('b');
    const repo = new FakeRepository([a, b]);
    const extractor = fakeKabumExtractor({
      [a.url]: new Error('socket hang up'),
      [b.url]: { priceCents: 5000, title: 'Produto B', available: true },
    });

    const summary = await collectRound({
      repo,
      extractors: [extractor],
      notify: silentNotify,
      now: () => NOW,
      log: () => undefined,
    });

    assert.deepEqual(summary, { ok: 1, failed: 1 });
    assert.equal(repo.errors[0]?.errorType, 'UNEXPECTED');
    assert.equal(repo.errors[0]?.errorMessage, 'socket hang up');
  });

  it('finishes the round when recording the error also fails', async () => {
    const a = product('a');
    const repo = new FakeRepository([a]);
    repo.recordErrorFails = true;
    const logs: Record<string, unknown>[] = [];
    const extractor = fakeKabumExtractor({
      [a.url]: new Error('boom'),
    });

    const summary = await collectRound({
      repo,
      extractors: [extractor],
      notify: silentNotify,
      now: () => NOW,
      log: (entry) => logs.push(entry),
    });

    assert.deepEqual(summary, { ok: 0, failed: 1 });
    assert.equal(logs.at(-1)?.event, 'record_failed');
  });
});

describe('collectRound alerts (US-04)', () => {
  it('sends a price alert with link, records it, and sends the failure notice', async () => {
    const a = product('a');
    const b = product('b');
    const repo = new FakeRepository([a, b]);
    const { notify, messages } = recordingNotify();
    const extractor = fakeKabumExtractor({
      [a.url]: { priceCents: 149900, title: 'Notebook X', available: true },
      [b.url]: new ExtractionError('PARSE_FAILED', 'no price', {
        store: 'kabum',
        url: b.url,
      }),
    });

    const summary = await collectRound({
      repo,
      extractors: [extractor],
      notify,
      now: () => NOW,
      log: () => undefined,
    });

    assert.deepEqual(summary, { ok: 1, failed: 1 });
    assert.deepEqual(messages, [
      {
        title: 'Preço abaixo do alvo: Notebook X',
        body: 'Notebook X por R$ 1.499,00',
        click: a.url,
      },
      {
        title: 'Falha na coleta de preços',
        body: '1 produto(s) falharam: PARSE_FAILED x1',
      },
    ]);
    assert.deepEqual(repo.alerts, [
      { productId: 'a', priceCents: 149900, at: NOW_ISO },
    ]);
  });

  it('does not alert again at the same price, but does on a new low', async () => {
    const a = product('a');
    const repo = new FakeRepository([a]);
    const { notify, messages } = recordingNotify();
    const outcomes: Record<string, ExtractionResult> = {
      [a.url]: { priceCents: 149900, title: 'Notebook X', available: true },
    };
    const run = () =>
      collectRound({
        repo,
        extractors: [fakeKabumExtractor(outcomes)],
        notify,
        now: () => NOW,
        log: () => undefined,
      });

    await run(); // first crossing of the target: alert
    await run(); // same price: no alert
    outcomes[a.url] = {
      priceCents: 140000,
      title: 'Notebook X',
      available: true,
    };
    await run(); // below last alerted price: alert

    assert.deepEqual(
      repo.alerts.map((alert) => alert.priceCents),
      [149900, 140000],
    );
    assert.equal(messages.length, 2);
  });

  it('keeps the round going when the alert or the failure notice cannot be sent', async () => {
    const a = product('a');
    const b = product('b');
    const repo = new FakeRepository([a, b]);
    const logs: Record<string, unknown>[] = [];
    const { notify } = recordingNotify(new Error('ntfy responded HTTP 500'));
    const extractor = fakeKabumExtractor({
      [a.url]: { priceCents: 149900, title: 'Notebook X', available: true },
      [b.url]: new Error('boom'),
    });

    const summary = await collectRound({
      repo,
      extractors: [extractor],
      notify,
      now: () => NOW,
      log: (entry) => logs.push(entry),
    });

    assert.deepEqual(summary, { ok: 1, failed: 1 });
    assert.deepEqual(repo.alerts, []);
    assert.deepEqual(
      logs.map((entry) => entry.event),
      ['collected', 'alert_failed', 'failed', 'notice_failed'],
    );
  });

  it('sends no failure notice when every product succeeds', async () => {
    const a = product('a');
    const repo = new FakeRepository([a]);
    const { notify, messages } = recordingNotify();
    const extractor = fakeKabumExtractor({
      [a.url]: { priceCents: 199900, title: 'Produto A', available: true },
    });

    const summary = await collectRound({
      repo,
      extractors: [extractor],
      notify,
      now: () => NOW,
      log: () => undefined,
    });

    assert.deepEqual(summary, { ok: 1, failed: 0 });
    assert.deepEqual(messages, []);
  });
});

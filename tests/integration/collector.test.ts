import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { collectRound } from '../../src/collector.ts';
import {
  ExtractionError,
  type ExtractionResult,
  type PriceExtractor,
  type Product,
} from '../../src/domain/index.ts';
import type {
  CollectorRepository,
  NewCollectionError,
  NewPrice,
} from '../../src/storage/repository.ts';

const NOW = new Date('2026-12-01T12:00:00.000Z');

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
      now: () => NOW,
      log: (entry) => logs.push(entry),
    });

    assert.deepEqual(summary, { ok: 0, failed: 1 });
    assert.equal(logs.at(-1)?.event, 'record_failed');
  });
});

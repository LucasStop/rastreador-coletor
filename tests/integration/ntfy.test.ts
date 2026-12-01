import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildFailureNotice,
  buildPriceAlert,
  createNtfyNotifier,
} from '../../src/notifications/ntfy.ts';

const TOPIC = 'test-topic';
const TOKEN = 'fake';
const config = {
  url: 'https://ntfy.example.test',
  topic: TOPIC,
  token: TOKEN,
};

interface SentRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

// Fake fetch: records the request and answers with the canned status.
function fakeFetch(status = 200) {
  const sent: SentRequest[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: init?.headers as Record<string, string>,
      body: String(init?.body),
    });
    return new Response(null, { status });
  };
  return { fetchImpl, sent };
}

describe('createNtfyNotifier (US-04)', () => {
  it('posts the body to the topic URL with Title, Click and token', async () => {
    const { fetchImpl, sent } = fakeFetch();
    const notify = createNtfyNotifier(config, fetchImpl);

    await notify({
      title: 'Coleta com falha',
      body: '1 produto(s) falharam: BLOCKED x1',
      click: 'https://www.kabum.com.br/produto/1',
    });

    assert.deepEqual(sent, [
      {
        url: `https://ntfy.example.test/${TOPIC}`,
        method: 'POST',
        headers: {
          Title: 'Coleta com falha',
          Click: 'https://www.kabum.com.br/produto/1',
          Authorization: `Bearer ${TOKEN}`,
        },
        body: '1 produto(s) falharam: BLOCKED x1',
      },
    ]);
  });

  it('encodes a non-ASCII title as RFC 2047 base64 UTF-8', async () => {
    const { fetchImpl, sent } = fakeFetch();
    const notify = createNtfyNotifier(config, fetchImpl);
    const title = 'Preço abaixo do alvo: Notebook';

    await notify({ title, body: 'x' });

    const header = sent[0]!.headers.Title!;
    const match = /^=\?UTF-8\?B\?(.+)\?=$/.exec(header);
    assert.ok(match, `unexpected Title header: ${header}`);
    assert.equal(Buffer.from(match[1]!, 'base64').toString('utf8'), title);
  });

  it('omits Authorization when no token is configured', async () => {
    const { fetchImpl, sent } = fakeFetch();
    const notify = createNtfyNotifier(
      { url: 'https://ntfy.example.test/', topic: TOPIC },
      fetchImpl,
    );

    await notify({ title: 'Oi', body: 'x' });

    assert.equal(sent[0]!.url, `https://ntfy.example.test/${TOPIC}`);
    assert.equal(sent[0]!.headers.Authorization, undefined);
  });

  it('throws the HTTP status without the topic or URL', async () => {
    const { fetchImpl } = fakeFetch(403);
    const notify = createNtfyNotifier(config, fetchImpl);

    await assert.rejects(notify({ title: 'Oi', body: 'x' }), {
      message: 'ntfy responded HTTP 403',
    });
  });

  it('hides the network cause, which can echo the topic', async () => {
    const notify = createNtfyNotifier(config, async () => {
      throw new TypeError(`fetch failed for ${config.url}/${TOPIC}`);
    });

    await assert.rejects(notify({ title: 'Oi', body: 'x' }), (error) => {
      assert.equal(error instanceof Error, true);
      assert.equal((error as Error).message, 'ntfy request failed');
      assert.equal(String(error).includes(TOPIC), false);
      return true;
    });
  });
});

describe('ntfy message builders (US-04)', () => {
  it('builds a price alert with name, BRL price and product link', () => {
    assert.deepEqual(
      buildPriceAlert({
        productName: 'Notebook X',
        priceCents: 149900,
        productUrl: 'https://www.kabum.com.br/produto/1',
      }),
      {
        title: 'Preço abaixo do alvo: Notebook X',
        body: 'Notebook X por R$ 1.499,00',
        click: 'https://www.kabum.com.br/produto/1',
      },
    );
  });

  it('builds one consolidated failure notice with counts per error type', () => {
    assert.deepEqual(buildFailureNotice(3, { PARSE_FAILED: 1, BLOCKED: 2 }), {
      title: 'Falha na coleta de preços',
      body: '3 produto(s) falharam: BLOCKED x2, PARSE_FAILED x1',
    });
  });
});

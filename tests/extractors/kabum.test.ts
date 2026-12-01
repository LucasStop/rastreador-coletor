import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ExtractionError } from '../../src/domain/index.ts';
import {
  KabumExtractor,
  parseKabumProductHtml,
  parsePriceToCents,
} from '../../src/extractors/index.ts';

const FIXTURES_DIR = join(import.meta.dirname, '..', 'fixtures', 'kabum');
const VALID_PRODUCT_URL =
  'https://www.kabum.com.br/produto/380745/ssd-kingston-nv2-1tb';

function loadFixture(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), 'utf8');
}

describe('KabumExtractor', () => {
  it('extracts priceCents, title, and available=true from available product fixture', async () => {
    const html = loadFixture('product-available.html');
    const extractor = new KabumExtractor({
      fetchHtml: async () => html,
    });

    const result = await extractor.extract(VALID_PRODUCT_URL);

    assert.equal(extractor.store, 'kabum');
    assert.deepEqual(result, {
      priceCents: 38990,
      title:
        'SSD Kingston NV2 1TB, M.2 2280 PCIe, NVMe, Leitura: 3500 MB/s e Gravação: 2100 MB/s',
      available: true,
    });
  });

  it('extracts available=false from unavailable product fixture', async () => {
    const html = loadFixture('product-unavailable.html');
    const extractor = new KabumExtractor({
      fetchHtml: async () => html,
    });

    const result = await extractor.extract(
      'https://www.kabum.com.br/produto/999999/placa-de-video-exemplo',
    );

    assert.deepEqual(result, {
      priceCents: 0,
      title: 'Placa de Vídeo Exemplo 8GB GDDR6',
      available: false,
    });
  });

  it('throws ExtractionError(PARSE_FAILED) when selectors and metadata are missing', async () => {
    const html = loadFixture('product-broken.html');
    const extractor = new KabumExtractor({
      fetchHtml: async () => html,
    });

    await assert.rejects(
      () => extractor.extract(VALID_PRODUCT_URL),
      (error: unknown) =>
        error instanceof ExtractionError &&
        error.code === 'PARSE_FAILED' &&
        error.store === 'kabum' &&
        error.url === VALID_PRODUCT_URL,
    );
  });

  it('throws ExtractionError(BLOCKED) on Cloudflare/CAPTCHA challenge page', async () => {
    const html = loadFixture('product-blocked.html');
    const extractor = new KabumExtractor({
      fetchHtml: async () => html,
    });

    await assert.rejects(
      () => extractor.extract(VALID_PRODUCT_URL),
      (error: unknown) =>
        error instanceof ExtractionError &&
        error.code === 'BLOCKED' &&
        error.store === 'kabum',
    );
  });

  it('rejects non-https, search (/busca/), and off-domain URLs without calling fetchHtml', async () => {
    let called = false;
    const extractor = new KabumExtractor({
      fetchHtml: async () => {
        called = true;
        return '';
      },
    });

    const invalidUrls = [
      'not-a-url',
      'http://www.kabum.com.br/produto/380745/ssd',
      'https://www.kabum.com.br/busca/ssd',
      'https://www.kabum.com.br/',
      'https://example.com/produto/380745/ssd',
    ];

    for (const url of invalidUrls) {
      await assert.rejects(
        () => extractor.extract(url),
        (error: unknown) =>
          error instanceof ExtractionError &&
          error.code === 'INVALID_URL' &&
          error.store === 'kabum',
      );
    }

    assert.equal(called, false);
  });

  it('falls back to DOM selectors when JSON-LD is absent', () => {
    const html = `
      <!doctype html>
      <html>
        <body>
          <h1>Memória RAM 16GB DDR5</h1>
          <h4 class="finalPrice">R$ 1.299,90</h4>
        </body>
      </html>
    `;

    const result = parseKabumProductHtml(html, VALID_PRODUCT_URL);
    assert.deepEqual(result, {
      priceCents: 129990,
      title: 'Memória RAM 16GB DDR5',
      available: true,
    });
  });

  it('parses prices into integer cents accurately', () => {
    assert.equal(parsePriceToCents('R$ 1.299,90'), 129990);
    assert.equal(parsePriceToCents('389.90'), 38990);
    assert.equal(parsePriceToCents(19.99), 1999);
    assert.equal(parsePriceToCents('0'), 0);
    assert.equal(parsePriceToCents(''), null);
    assert.equal(parsePriceToCents('indisponível'), null);
    assert.equal(parsePriceToCents(-10), null);
  });
});

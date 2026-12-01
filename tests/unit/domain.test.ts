import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  ExtractionResult,
  PriceExtractor,
} from '../../src/domain/index.ts';

describe('PriceExtractor contract', () => {
  it('resolves extraction result shape', async () => {
    const extractor: PriceExtractor = {
      store: 'kabum',
      async extract(): Promise<ExtractionResult> {
        return {
          priceCents: 199900,
          title: 'Sample Product',
          available: true,
        };
      },
    };

    const result = await extractor.extract(
      'https://www.kabum.com.br/produto/1',
    );
    assert.deepEqual(result, {
      priceCents: 199900,
      title: 'Sample Product',
      available: true,
    });
  });
});

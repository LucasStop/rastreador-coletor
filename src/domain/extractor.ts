import type { Store } from './types.ts';

export interface ExtractionResult {
  priceCents: number;
  title: string;
  available: boolean;
}

export interface PriceExtractor {
  readonly store: Store;
  extract(url: string): Promise<ExtractionResult>;
}

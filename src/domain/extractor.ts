import type { Store } from './types.ts';

export interface ExtractionResult {
  priceCents: number;
  title: string;
  available: boolean;
}

export type ExtractionErrorCode =
  'INVALID_URL' | 'BLOCKED' | 'NAVIGATION_FAILED' | 'PARSE_FAILED';

export class ExtractionError extends Error {
  readonly code: ExtractionErrorCode;
  readonly store: Store;
  readonly url: string;

  constructor(
    code: ExtractionErrorCode,
    message: string,
    options: { store: Store; url: string; cause?: unknown },
  ) {
    super(message, { cause: options.cause });
    this.name = 'ExtractionError';
    this.code = code;
    this.store = options.store;
    this.url = options.url;
  }
}

export interface PriceExtractor {
  readonly store: Store;
  extract(url: string): Promise<ExtractionResult>;
}

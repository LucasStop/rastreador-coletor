import { ExtractionError, type PriceExtractor } from './domain/index.ts';
import type { CollectorRepository } from './storage/repository.ts';

export interface RoundSummary {
  ok: number;
  failed: number;
}

export interface RoundDeps {
  repo: CollectorRepository;
  extractors: PriceExtractor[];
  now: () => Date;
  log?: (entry: Record<string, unknown>) => void;
}

const printJson = (entry: Record<string, unknown>) =>
  console.log(JSON.stringify(entry));

export async function collectRound({
  repo,
  extractors,
  now,
  log = printJson,
}: RoundDeps): Promise<RoundSummary> {
  const extractorByStore = new Map(
    extractors.map((extractor) => [extractor.store, extractor]),
  );
  const summary: RoundSummary = { ok: 0, failed: 0 };

  // ponytail: sequential; parallelize only if a round exceeds the 5 min budget in ARCHITECTURE.
  for (const product of await repo.listActiveProducts()) {
    try {
      const extractor = extractorByStore.get(product.store);
      if (!extractor) {
        throw new Error(`No extractor registered for store ${product.store}`);
      }

      const result = await extractor.extract(product.url);
      const collectedAt = now().toISOString();
      await repo.insertPrice({
        productId: product.id,
        priceCents: result.priceCents,
        available: result.available,
        collectedAt,
      });
      await repo.updateProductTitle(product.id, result.title);

      summary.ok += 1;
      log({
        event: 'collected',
        productId: product.id,
        store: product.store,
        priceCents: result.priceCents,
        available: result.available,
        collectedAt,
      });
    } catch (error) {
      summary.failed += 1;
      const errorType =
        error instanceof ExtractionError ? error.code : 'UNEXPECTED';
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      log({
        event: 'failed',
        productId: product.id,
        store: product.store,
        errorType,
        errorMessage,
      });

      try {
        await repo.insertCollectionError({
          productId: product.id,
          store: product.store,
          errorType,
          errorMessage,
        });
      } catch (recordError) {
        log({
          event: 'record_failed',
          productId: product.id,
          message:
            recordError instanceof Error
              ? recordError.message
              : String(recordError),
        });
      }
    }
  }

  return summary;
}

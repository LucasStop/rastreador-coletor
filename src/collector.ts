import {
  ExtractionError,
  type PriceExtractor,
  shouldAlert,
} from './domain/index.ts';
import {
  buildFailureNotice,
  buildPriceAlert,
  type Notify,
} from './notifications/ntfy.ts';
import type { CollectorRepository } from './storage/repository.ts';

export interface RoundSummary {
  ok: number;
  failed: number;
}

export interface RoundDeps {
  repo: CollectorRepository;
  extractors: PriceExtractor[];
  notify: Notify;
  now: () => Date;
  log?: (entry: Record<string, unknown>) => void;
}

const printJson = (entry: Record<string, unknown>) =>
  console.log(JSON.stringify(entry));

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export async function collectRound({
  repo,
  extractors,
  notify,
  now,
  log = printJson,
}: RoundDeps): Promise<RoundSummary> {
  const extractorByStore = new Map(
    extractors.map((extractor) => [extractor.store, extractor]),
  );
  const summary: RoundSummary = { ok: 0, failed: 0 };
  const errorTypes: Record<string, number> = {};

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

      // Inner try: a failed alert must not count as a failed extraction.
      if (
        shouldAlert({
          available: result.available,
          priceCents: result.priceCents,
          targetPriceCents: product.targetPriceCents,
          lastAlertedPriceCents: product.lastAlertedPriceCents,
        })
      ) {
        try {
          await notify(
            buildPriceAlert({
              productName: result.title,
              priceCents: result.priceCents,
              productUrl: product.url,
            }),
          );
          await repo.markAlerted(product.id, result.priceCents, collectedAt);
          log({
            event: 'alerted',
            productId: product.id,
            store: product.store,
            priceCents: result.priceCents,
          });
        } catch (alertError) {
          log({
            event: 'alert_failed',
            productId: product.id,
            message: messageOf(alertError),
          });
        }
      }
    } catch (error) {
      summary.failed += 1;
      const errorType =
        error instanceof ExtractionError ? error.code : 'UNEXPECTED';
      const errorMessage = messageOf(error);
      errorTypes[errorType] = (errorTypes[errorType] ?? 0) + 1;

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
          message: messageOf(recordError),
        });
      }
    }
  }

  if (summary.failed > 0) {
    try {
      await notify(buildFailureNotice(summary.failed, errorTypes));
    } catch (noticeError) {
      log({ event: 'notice_failed', message: messageOf(noticeError) });
    }
  }

  return summary;
}

export interface AlertInput {
  available: boolean;
  priceCents: number;
  targetPriceCents: number;
  lastAlertedPriceCents: number | null;
}

// Alert once when the target is first reached, then again only on a new low.
export function shouldAlert({
  available,
  priceCents,
  targetPriceCents,
  lastAlertedPriceCents,
}: AlertInput): boolean {
  return (
    available &&
    priceCents <= targetPriceCents &&
    (lastAlertedPriceCents === null || priceCents < lastAlertedPriceCents)
  );
}

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type AlertInput, shouldAlert } from '../../src/domain/index.ts';

const base: AlertInput = {
  available: true,
  priceCents: 149900,
  targetPriceCents: 150000,
  lastAlertedPriceCents: null,
};

describe('shouldAlert (US-04)', () => {
  it('alerts the first time the price reaches the target', () => {
    assert.equal(shouldAlert(base), true);
  });

  it('alerts when the price equals the target', () => {
    assert.equal(shouldAlert({ ...base, priceCents: 150000 }), true);
  });

  it('does not alert while the price is above the target', () => {
    assert.equal(shouldAlert({ ...base, priceCents: 150001 }), false);
  });

  it('does not alert for an unavailable product even below target', () => {
    assert.equal(shouldAlert({ ...base, available: false }), false);
  });

  it('does not alert again at the same price already alerted', () => {
    assert.equal(
      shouldAlert({ ...base, lastAlertedPriceCents: 149900 }),
      false,
    );
  });

  it('alerts again only when the price drops below the last alerted price', () => {
    assert.equal(
      shouldAlert({
        ...base,
        priceCents: 140000,
        lastAlertedPriceCents: 149900,
      }),
      true,
    );
  });

  it('does not alert when the price rises but stays under target', () => {
    assert.equal(
      shouldAlert({
        ...base,
        priceCents: 149950,
        lastAlertedPriceCents: 149900,
      }),
      false,
    );
  });
});

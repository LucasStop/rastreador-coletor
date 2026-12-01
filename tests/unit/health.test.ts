import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getCollectorStatus } from '../../src/health.ts';

describe('getCollectorStatus', () => {
  it('returns ok status', () => {
    assert.deepEqual(getCollectorStatus(), { status: 'ok' });
  });
});

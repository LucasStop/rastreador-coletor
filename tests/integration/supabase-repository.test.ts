import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseRepository } from '../../src/storage/supabase.ts';

interface FakeResult {
  data?: unknown;
  error?: { message: string } | null;
}

interface FakeCall {
  table: string;
  method: string;
  args: unknown[];
}

interface FakeQuery extends PromiseLike<{
  data: unknown;
  error: { message: string } | null;
}> {
  select(...args: unknown[]): FakeQuery;
  eq(...args: unknown[]): FakeQuery;
  insert(...args: unknown[]): FakeQuery;
  update(...args: unknown[]): FakeQuery;
}

// Records every PostgREST call and resolves with the canned result.
function fakeSupabase(response: FakeResult) {
  const calls: FakeCall[] = [];
  const resolved = {
    data: response.data ?? null,
    error: response.error ?? null,
  };

  const from = (table: string): FakeQuery => {
    const record =
      (method: string) =>
      (...args: unknown[]): FakeQuery => {
        calls.push({ table, method, args });
        return query;
      };
    const query: FakeQuery = {
      select: record('select'),
      eq: record('eq'),
      insert: record('insert'),
      update: record('update'),
      then: (onFulfilled, onRejected) =>
        Promise.resolve(resolved).then(onFulfilled, onRejected),
    };
    return query;
  };

  return {
    client: { from } as unknown as SupabaseClient,
    calls,
  };
}

describe('createSupabaseRepository (US-03)', () => {
  it('lists active products mapped to the domain shape', async () => {
    const { client, calls } = fakeSupabase({
      data: [
        {
          id: 'p1',
          user_id: 'u1',
          url: 'https://www.kabum.com.br/produto/1',
          store: 'kabum',
          target_price_cents: 150000,
          title: null,
          active: true,
          last_alerted_at: null,
          last_alerted_price_cents: null,
          created_at: '2026-11-01T00:00:00.000Z',
          updated_at: '2026-11-01T00:00:00.000Z',
        },
      ],
    });

    const products =
      await createSupabaseRepository(client).listActiveProducts();

    assert.deepEqual(calls, [
      { table: 'products', method: 'select', args: ['*'] },
      { table: 'products', method: 'eq', args: ['active', true] },
    ]);
    assert.deepEqual(products, [
      {
        id: 'p1',
        userId: 'u1',
        url: 'https://www.kabum.com.br/produto/1',
        store: 'kabum',
        targetPriceCents: 150000,
        title: null,
        active: true,
        lastAlertedAt: null,
        lastAlertedPriceCents: null,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    ]);
  });

  it('writes price, title and error rows with the table column names', async () => {
    const { client, calls } = fakeSupabase({});
    const repo = createSupabaseRepository(client);

    await repo.insertPrice({
      productId: 'p1',
      priceCents: 199900,
      available: true,
      collectedAt: '2026-12-01T12:00:00.000Z',
    });
    await repo.updateProductTitle('p1', 'Produto');
    await repo.insertCollectionError({
      productId: 'p1',
      store: 'kabum',
      errorType: 'PARSE_FAILED',
      errorMessage: 'Could not extract product price',
    });

    assert.deepEqual(calls, [
      {
        table: 'price_history',
        method: 'insert',
        args: [
          {
            product_id: 'p1',
            price_cents: 199900,
            available: true,
            collected_at: '2026-12-01T12:00:00.000Z',
          },
        ],
      },
      { table: 'products', method: 'update', args: [{ title: 'Produto' }] },
      { table: 'products', method: 'eq', args: ['id', 'p1'] },
      {
        table: 'collection_errors',
        method: 'insert',
        args: [
          {
            product_id: 'p1',
            store: 'kabum',
            error_type: 'PARSE_FAILED',
            error_message: 'Could not extract product price',
          },
        ],
      },
    ]);
  });

  it('marks a product as alerted with the column names', async () => {
    const { client, calls } = fakeSupabase({});

    await createSupabaseRepository(client).markAlerted(
      'p1',
      149900,
      '2026-12-01T12:00:00.000Z',
    );

    assert.deepEqual(calls, [
      {
        table: 'products',
        method: 'update',
        args: [
          {
            last_alerted_at: '2026-12-01T12:00:00.000Z',
            last_alerted_price_cents: 149900,
          },
        ],
      },
      { table: 'products', method: 'eq', args: ['id', 'p1'] },
    ]);
  });

  it('throws when Supabase returns an error', async () => {
    const { client } = fakeSupabase({
      error: { message: 'permission denied for table products' },
    });

    await assert.rejects(
      createSupabaseRepository(client).listActiveProducts(),
      {
        message:
          'Supabase request failed: permission denied for table products',
      },
    );
  });
});

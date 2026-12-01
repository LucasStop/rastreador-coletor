import type { SupabaseClient } from '@supabase/supabase-js';
import type { Product, Store } from '../domain/index.ts';
import type {
  CollectorRepository,
  NewCollectionError,
  NewPrice,
} from './repository.ts';

interface ProductRow {
  id: string;
  user_id: string;
  url: string;
  store: Store;
  target_price_cents: number;
  title: string | null;
  active: boolean;
  last_alerted_at: string | null;
  last_alerted_price_cents: number | null;
  created_at: string;
  updated_at: string;
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    userId: row.user_id,
    url: row.url,
    store: row.store,
    targetPriceCents: row.target_price_cents,
    title: row.title,
    active: row.active,
    lastAlertedAt: row.last_alerted_at,
    lastAlertedPriceCents: row.last_alerted_price_cents,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function assertNoError(error: { message: string } | null): void {
  if (error) {
    throw new Error(`Supabase request failed: ${error.message}`);
  }
}

export function createSupabaseRepository(
  client: SupabaseClient,
): CollectorRepository {
  return {
    async listActiveProducts() {
      const { data, error } = await client
        .from('products')
        .select('*')
        .eq('active', true);
      assertNoError(error);
      return (data as ProductRow[]).map(toProduct);
    },

    async insertPrice(price: NewPrice) {
      const { error } = await client.from('price_history').insert({
        product_id: price.productId,
        price_cents: price.priceCents,
        available: price.available,
        collected_at: price.collectedAt,
      });
      assertNoError(error);
    },

    // updated_at is refreshed by the set_products_updated_at trigger.
    async updateProductTitle(productId: string, title: string) {
      const { error } = await client
        .from('products')
        .update({ title })
        .eq('id', productId);
      assertNoError(error);
    },

    async markAlerted(productId: string, priceCents: number, at: string) {
      const { error } = await client
        .from('products')
        .update({
          last_alerted_at: at,
          last_alerted_price_cents: priceCents,
        })
        .eq('id', productId);
      assertNoError(error);
    },

    async insertCollectionError(collectionError: NewCollectionError) {
      const { error } = await client.from('collection_errors').insert({
        product_id: collectionError.productId,
        store: collectionError.store,
        error_type: collectionError.errorType,
        error_message: collectionError.errorMessage,
      });
      assertNoError(error);
    },
  };
}

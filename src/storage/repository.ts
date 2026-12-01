import type { CollectionError, PriceRecord, Product } from '../domain/index.ts';

export type NewPrice = Pick<
  PriceRecord,
  'productId' | 'priceCents' | 'available' | 'collectedAt'
>;

export type NewCollectionError = Omit<CollectionError, 'id' | 'occurredAt'>;

export interface CollectorRepository {
  listActiveProducts(): Promise<Product[]>;
  insertPrice(price: NewPrice): Promise<void>;
  updateProductTitle(productId: string, title: string): Promise<void>;
  markAlerted(productId: string, priceCents: number, at: string): Promise<void>;
  insertCollectionError(error: NewCollectionError): Promise<void>;
}

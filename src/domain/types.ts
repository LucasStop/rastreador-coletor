export type Store = 'kabum';

export interface Product {
  id: string;
  userId: string;
  url: string;
  store: Store;
  targetPriceCents: number;
  title: string | null;
  active: boolean;
  lastAlertedAt: string | null;
  lastAlertedPriceCents: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PriceRecord {
  id: string;
  productId: string;
  priceCents: number;
  currency: string;
  available: boolean;
  collectedAt: string;
}

export interface CollectionError {
  id: string;
  productId: string;
  store: Store;
  errorType: string;
  errorMessage: string;
  occurredAt: string;
}

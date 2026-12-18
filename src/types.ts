export type AdminView = 'dashboard' | 'products' | 'form' | 'categories' | 'reviews' | 'storefront' | 'settings';

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  price: number;
  available: boolean;
  bestseller?: boolean;
  images: string[];
  description?: string;
  options?: string;
  /** Price of the Bivaay ribbon wrap + handwritten card for this product (₹, 0 = free). */
  giftPrice: number;
  /** Shipping price for this product (₹, 0 = free shipping). */
  shippingPrice: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  image?: string;
  createdAtMs: number;
}

/** A product review. Customers post them from the shop; the admin can also add, edit, hide or delete any of them. */
export interface Review {
  id: string;
  productId: string;
  productName: string;
  name: string;
  /** Whole number 1 to 5. */
  rating: number;
  text: string;
  city: string;
  /** Private contact email (kept in a separate admin-only collection, never shown in the shop). */
  email: string;
  /** Shown in the shop only while true. */
  visible: boolean;
  /** Shows the green "Verified" chip in the shop. */
  verified: boolean;
  source: 'admin' | 'customer';
  createdAtMs: number;
}

export interface ReviewDraft {
  productId: string;
  productName: string;
  name: string;
  rating: number;
  text: string;
  city: string;
  email: string;
  visible: boolean;
  verified: boolean;
}

/** Store-wide details the shop reads: the WhatsApp number for custom orders and an optional contact email. */
export interface StoreSettings {
  /** Digits only with country code, e.g. 919876543210. Empty = not set. */
  whatsapp: string;
  email: string;
}

export interface ProductDraft {
  id?: string;
  name: string;
  category: string;
  price: number;
  bestseller?: boolean;
  images: string[];
  description?: string;
  options?: string;
  giftPrice: number;
  shippingPrice: number;
}

/** Used for products saved before these fields existed. Same as the shop's fallback. */
export const DEFAULT_GIFT_PRICE = 49;
export const DEFAULT_SHIPPING_PRICE = 79;

export const VALIDATION_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LENGTH: 128,
  MIN_NAME_LENGTH: 1,
  MAX_NAME_LENGTH: 180,
  MIN_CATEGORY_LENGTH: 1,
  MAX_CATEGORY_LENGTH: 80,
  MIN_PRICE: 1,
  MAX_PRICE: 10000000,
  MAX_FEE: 100000,
  MIN_IMAGES: 1,
  MAX_IMAGES: 3,
  MAX_IMAGE_STR_LENGTH: 450000,
  MAX_REVIEW_NAME: 80,
  MAX_REVIEW_TEXT: 1000,
} as const;

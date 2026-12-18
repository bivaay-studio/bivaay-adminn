import { Category, DEFAULT_GIFT_PRICE, DEFAULT_SHIPPING_PRICE, Product } from '../types';

export const STUDIO_LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAnWD9sfS1Ck87cG45_44c7EYt6Z9NMrhRk4PLGAFv3bC0EH2VZKzo2ygJXl_GzA9mPbMSm22x3qeVK584BuBRiHN1crOAvaSvtblhO1ek7y3meefYMXxfFoRn4HB_q-G1ho3pkCzcYRLdQ3o1tDJYCYkATQ7n4Zx7Ndw798ntrWkmmzDtEDYZzN9nvtz5CB1cTXiJFaAwykfrRnbMicTyZmdKxxXf44A49pYzXFOUSux54jaSYnSlLXRCaWw';

export const DEFAULT_CATEGORY_NAMES: string[] = [
  'Resin Art',
  'Handmade Candles',
  'Handmade Soaps',
  'Forever Bouquets',
  '3D Printed Goodies',
  'Handmade Crafts',
  'Custom Gifts',
];

export const SEED_PRODUCTS_BASE: Array<{
  id: string;
  name: string;
  category: string;
  price: number;
  available: boolean;
  images: string[];
  description?: string;
  options?: string;
}> = [
  { id: 'resin-ocean-art', name: 'Resin Ocean Art', category: 'Resin Art', price: 799, available: true, images: ['/images/ocianart.jpg', '/images/resin%20art.jpg'], options: '8 inch Coaster Set = 799\n12 inch Wall Art = 1299\n16 inch Tray = 1699' },
  { id: 'mogra-glow-candle', name: 'Mogra Glow Candle', category: 'Handmade Candles', price: 549, available: true, images: ['/images/mograglowcandle.jpg'], options: 'Single Jar (180g) = 549\nGifting Duo Pack = 549' },
  { id: 'forever-flower-bouquet', name: 'Forever Flower Bouquet', category: 'Forever Bouquets', price: 699, available: true, images: ['/images/flower2.jpg'], options: 'Sunshine Daisy Mix = 699\nTerracotta & Sage Wrap = 699' },
  { id: 'handmade-soap-bar', name: 'Handmade Soap Bar', category: 'Handmade Soaps', price: 249, available: true, images: ['/images/soapbar.jpg'], options: 'Rose & Clay (110g) = 249\nHaldi & Chandan (110g) = 249' },
  { id: 'mini-3d-dino', name: 'Mini 3D Dino', category: '3D Printed Goodies', price: 349, available: true, images: ['/images/minidino3d.jpg'], options: 'Sage Green Matte = 349\nTerracotta Clay = 349\nPeacock Teal = 349' },
  { id: 'personalised-resin-name-art', name: 'Personalised Resin Name Art', category: 'Custom Gifts', price: 999, available: true, images: ['/images/resin%20art.jpg'], options: 'Pressed Petals & Gold = 999\nTeal & Gold Foil = 999' },
  { id: 'handpainted-studio-craft-kit', name: 'Handcrafted Keepsake Tray', category: 'Handmade Crafts', price: 649, available: true, images: ['/images/handmadecraft.jpg'], options: 'Warm Beige Botanical = 649\nTerracotta Sunburst = 649' },
];

export function makeSlugId(prefix: string, label: string, fallbackIndex?: number): string {
  const clean = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const suffix = fallbackIndex !== undefined ? String(fallbackIndex) : Math.random().toString(36).slice(2, 8);
  return `${prefix}_${clean || 'item'}_${suffix}`;
}

export function buildLocalSeedCategories(ownerId = 'local_preview'): Category[] {
  const baseTime = Date.now() - 100000;
  return DEFAULT_CATEGORY_NAMES.map((name, idx) => ({
    id: makeSlugId('cat', name, idx + 1),
    ownerId,
    name,
    createdAtMs: baseTime + idx * 1000,
  }));
}

export function buildLocalSeedProducts(ownerId = 'local_preview'): Product[] {
  const baseTime = Date.now() - 60000;
  return SEED_PRODUCTS_BASE.map((item, idx) => ({
    ...item,
    giftPrice: DEFAULT_GIFT_PRICE,
    shippingPrice: DEFAULT_SHIPPING_PRICE,
    ownerId,
    createdAtMs: baseTime + idx * 5000,
    updatedAtMs: baseTime + idx * 5000,
  }));
}

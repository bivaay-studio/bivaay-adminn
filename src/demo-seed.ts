import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { uploadImage } from './lib/imageUtils';

const PHOTO = '/demo.jpeg'; // admin/public/demo.jpg
const DESCRIPTION = 'Handmade with love. Demo product for testing.';

const PRODUCTS: [name: string, category: string, price: number][] = [
  ['Ocean Coaster Set', 'Resin Art', 799],
  ['Gold Leaf Tray', 'Resin Art', 1299],
  ['Mogra Candle', 'Handmade Candles', 549],
  ['Vanilla Jar Candle', 'Handmade Candles', 449],
  ['Rose Soap Bar', 'Handmade Soaps', 249],
  ['Haldi Soap Bar', 'Handmade Soaps', 229],
  ['Daisy Bouquet', 'Forever Bouquets', 699],
  ['Tulip Bouquet', 'Forever Bouquets', 899],
  ['Mini Dino', '3D Printed Goodies', 349],
  ['Desk Planter', '3D Printed Goodies', 399],
  ['Keepsake Box', 'Handmade Crafts', 649],
  ['Name Plate', 'Custom Gifts', 999],
];

async function run() {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to the admin first, then run this again.');

  const res = await fetch(PHOTO);
  const blob = await res.blob();
  if (!res.ok || !blob.type.startsWith('image/')) throw new Error('Put demo.jpeg inside admin/public first.');
  const image = await uploadImage(new File([blob], 'demo.jpeg', { type: blob.type }));

  const batch = writeBatch(db);
  PRODUCTS.forEach(([name, category, price], i) => {
    batch.set(doc(db, 'stores/main/products', `demo-${i + 1}`), {
      ownerId: user.uid,
      name,
      category,
      price,
      available: true,
      images: [image],
      description: DESCRIPTION,
      options: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
  console.log(`Added ${PRODUCTS.length} demo products.`);
}

run().catch((e) => console.error(e.message));

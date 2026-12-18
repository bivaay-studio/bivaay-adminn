import { useCallback, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_CATEGORY_NAMES,
  SEED_PRODUCTS_BASE,
  buildLocalSeedCategories,
  buildLocalSeedProducts,
  makeSlugId,
} from '../data/seedCatalog';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import { Access, errorCode, getAccess } from '../lib/authAccess';
import { normalizeWhatsApp } from '../lib/whatsapp';
import {
  Category,
  DEFAULT_GIFT_PRICE,
  DEFAULT_SHIPPING_PRICE,
  Product,
  ProductDraft,
  Review,
  ReviewDraft,
  StoreSettings,
  VALIDATION_LIMITS,
} from '../types';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function assertOnline() {
  if (!navigator.onLine) throw new Error('offline');
}

function validateId(id: string, fieldName: string): string {
  const trimmed = id.trim();
  if (
    !trimmed ||
    trimmed.length > VALIDATION_LIMITS.MAX_ID_LENGTH ||
    !VALIDATION_LIMITS.ID_REGEX.test(trimmed)
  ) {
    throw new Error(`Invalid ${fieldName}.`);
  }
  return trimmed;
}

function validateProductDraft(draft: ProductDraft): {
  name: string;
  category: string;
  price: number;
  images: string[];
  description: string;
  options: string;
  bestseller: boolean;
  giftPrice: number;
  shippingPrice: number;
} {
  const name = draft.name.trim();
  if (
    name.length < VALIDATION_LIMITS.MIN_NAME_LENGTH ||
    name.length > VALIDATION_LIMITS.MAX_NAME_LENGTH
  ) {
    throw new Error(`Product name must be between 1 and ${VALIDATION_LIMITS.MAX_NAME_LENGTH} characters.`);
  }

  const category = draft.category.trim();
  if (
    category.length < VALIDATION_LIMITS.MIN_CATEGORY_LENGTH ||
    category.length > VALIDATION_LIMITS.MAX_CATEGORY_LENGTH
  ) {
    throw new Error(`Category must be between 1 and ${VALIDATION_LIMITS.MAX_CATEGORY_LENGTH} characters.`);
  }

  const price = Number(draft.price);
  if (
    !Number.isFinite(price) ||
    price < VALIDATION_LIMITS.MIN_PRICE ||
    price > VALIDATION_LIMITS.MAX_PRICE
  ) {
    throw new Error('Price must be between ₹1 and ₹1,00,00,000.');
  }

  const images = draft.images
    .map((img) => img.trim())
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.MAX_IMAGES);

  if (images.length < VALIDATION_LIMITS.MIN_IMAGES) {
    throw new Error('Please upload at least 1 Main Product Image.');
  }

  for (const img of images) {
    if (img.length > VALIDATION_LIMITS.MAX_IMAGE_STR_LENGTH) {
      throw new Error('One of the images exceeds the maximum allowed size.');
    }
  }

  const description = (draft.description ?? '').trim().slice(0, 200);
  const options = (draft.options ?? '').trim().slice(0, 600);

  const fees = (['giftPrice', 'shippingPrice'] as const).map((key) => {
    const value = Number(draft[key]);
    if (!Number.isInteger(value) || value < 0 || value > VALIDATION_LIMITS.MAX_FEE) {
      throw new Error(`${key === 'giftPrice' ? 'Gift price' : 'Shipping price'} must be a whole number from ₹0 to ₹${VALIDATION_LIMITS.MAX_FEE}.`);
    }
    return value;
  });

  return { name, category, price, images, description, options, bestseller: !!draft.bestseller, giftPrice: fees[0], shippingPrice: fees[1] };
}

export function useStudioCatalog() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>(() => buildLocalSeedProducts());
  const [categories, setCategories] = useState<Category[]>(() => buildLocalSeedCategories());
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [isSeededInCloud, setIsSeededInCloud] = useState<boolean | null>(null);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [reviewRows, setReviewRows] = useState<Omit<Review, 'email'>[]>([]);
  const [reviewEmails, setReviewEmails] = useState<Record<string, string>>({});
  const [settings, setSettings] = useState<StoreSettings>({ whatsapp: '', email: '' });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [, setAuthTick] = useState(0);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setProducts(buildLocalSeedProducts());
        setCategories(buildLocalSeedCategories());
        setReviewRows([]);
        setReviewEmails({});
        setIsSeededInCloud(null);
        setLoadingCloud(false);
        setSettings({ whatsapp: '', email: '' });
        setSettingsLoaded(false);
      }
    });
    return unsub;
  }, []);

  // Only a listed email that has been verified is an admin. Everyone else never touches the database.
  const access: Access = authReady ? getAccess(user) : 'checking';
  const uid = access === 'admin' && user ? user.uid : null;

  useEffect(() => {
    if (!authReady || !uid) return;

    setLoadingCloud(true);
    let productsLoaded = false;
    let categoriesLoaded = false;

    const markReady = () => {
      if (productsLoaded && categoriesLoaded) {
        setLoadingCloud(false);
      }
    };

    const metaPath = `stores/main/meta`;
    getDoc(doc(db, metaPath, 'seed'))
      .then((snap) => {
        setIsSeededInCloud(snap.exists() && snap.data()?.seeded === true);
      })
      .catch((err) => console.warn('Seed check failed:', err));

    const productsPath = `stores/main/products`;
    const productsQ = query(
      collection(db, productsPath),
      orderBy('createdAt', 'asc')
    );

    const unsubProducts = onSnapshot(
      productsQ,
      (snap) => {
        const items: Product[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            name: String(data.name ?? ''),
            category: String(data.category ?? ''),
            price: Number(data.price ?? 0),
            available: Boolean(data.available),
            bestseller: data.bestseller === true,
            images: Array.isArray(data.images) ? data.images.map(String) : [],
            description: String(data.description ?? ''),
            options: String(data.options ?? ''),
            giftPrice: Number.isFinite(Number(data.giftPrice)) && data.giftPrice != null ? Number(data.giftPrice) : DEFAULT_GIFT_PRICE,
            shippingPrice: Number.isFinite(Number(data.shippingPrice)) && data.shippingPrice != null ? Number(data.shippingPrice) : DEFAULT_SHIPPING_PRICE,
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
          };
        });
        setProducts(items);
        productsLoaded = true;
        markReady();
      },
      (err) => {
        console.warn(err);
        setLoadingCloud(false);
        setAuthError(`Database problem: ${err.message}`);
      }
    );

    const categoriesPath = `stores/main/categories`;
    const categoriesQ = query(
      collection(db, categoriesPath),
      orderBy('createdAt', 'asc')
    );

    const unsubCategories = onSnapshot(
      categoriesQ,
      (snap) => {
        const items: Category[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            name: String(data.name ?? ''),
            image: String(data.image ?? ''),
            createdAtMs: toMillis(data.createdAt),
          };
        });
        setCategories(items);
        categoriesLoaded = true;
        markReady();
      },
      (err) => {
        console.warn(err);
        setLoadingCloud(false);
        setAuthError(`Database problem: ${err.message}`);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'stores/main/settings', 'site'),
      (snap) => {
        const data = snap.data();
        setSettings({ whatsapp: String(data?.whatsapp ?? ''), email: String(data?.email ?? '') });
        setSettingsLoaded(true);
      },
      (err) => {
        console.warn(err);
        setSettingsLoaded(true);
        setAuthError(`Database problem: ${err.message}`);
      }
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'stores/main/reviews'), orderBy('createdAt', 'desc')),
      (snap) => {
        setReviewRows(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              productId: String(data.productId ?? ''),
              productName: String(data.productName ?? ''),
              name: String(data.name ?? ''),
              rating: Math.min(5, Math.max(1, Math.round(Number(data.rating ?? 5)))),
              text: String(data.text ?? ''),
              city: String(data.city ?? ''),
              visible: data.visible !== false,
              verified: data.verified === true,
              source: data.source === 'customer' ? 'customer' : 'admin',
              createdAtMs: toMillis(data.createdAt),
            };
          })
        );
      },
      (err) => {
        console.warn(err);
        setAuthError(`Database problem: ${err.message} (publish the latest firestore.rules in the Firebase console)`);
      }
    );

    const unsubReviewContacts = onSnapshot(
      collection(db, 'stores/main/reviewContacts'),
      (snap) => {
        const emails: Record<string, string> = {};
        snap.docs.forEach((d) => {
          emails[d.id] = String(d.data().email ?? '');
        });
        setReviewEmails(emails);
      },
      (err) => console.warn(err)
    );

    return () => {
      unsubProducts();
      unsubCategories();
      unsubSettings();
      unsubReviews();
      unsubReviewContacts();
    };
  }, [authReady, uid]);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  // Links in the emails bring the person back to this site. If the site address is not on Firebase's
  // authorized list yet, fall back to Firebase's own page so the email still goes out.
  const withReturnLink = useCallback(async (send: (settings?: { url: string }) => Promise<void>) => {
    try {
      await send({ url: window.location.origin });
    } catch (err) {
      const code = errorCode(err);
      if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri' || code === 'auth/missing-continue-uri') {
        await send(undefined);
        return;
      }
      throw err;
    }
  }, []);

  const sendPasswordReset = useCallback(
    async (email: string) => {
      try {
        await withReturnLink((settings) => sendPasswordResetEmail(auth, email.trim(), settings));
      } catch (err) {
        // Same answer whether or not the email has an account, so nobody can use this to find out who is an admin.
        if (errorCode(err) === 'auth/user-not-found') return;
        throw err;
      }
    },
    [withReturnLink]
  );

  const sendVerification = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('Sign in first.');
    await withReturnLink((settings) => sendEmailVerification(current, settings));
  }, [withReturnLink]);

  /** After the person clicks the link in the email: re-read the account, then refresh the sign-in token the database checks. */
  const refreshVerification = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    if (current.emailVerified) await current.getIdToken(true);
    setAuthTick((n) => n + 1);
    return current.emailVerified;
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const seedStarterCatalog = useCallback(async () => {
    if (!uid) return;
    setSeedingCloud(true);
    const metaDocPath = `stores/main/meta/seed`;
    try {
      const existingMeta = await getDoc(doc(db, `stores/main/meta`, 'seed'));
      if (existingMeta.exists() && existingMeta.data()?.seeded === true) {
        setIsSeededInCloud(true);
        return;
      }

      // Batch 1: Categories (7 docs) + sentinel flag (1 doc) = 8 docs (<= 10 docs)
      const catBatch = writeBatch(db);
      DEFAULT_CATEGORY_NAMES.forEach((name, idx) => {
        const catId = makeSlugId('cat', name, idx + 1);
        catBatch.set(doc(db, `stores/main/categories`, catId), {
          id: catId,
          ownerId: uid,
          name,
          createdAt: serverTimestamp(),
        });
      });
      catBatch.set(doc(db, `stores/main/meta`, 'seed'), {
        ownerId: uid,
        seeded: true,
        updatedAt: serverTimestamp(),
      });
      await catBatch.commit();

      // Batch 2: Starter Products (6 docs <= 10 docs)
      const prodBatch = writeBatch(db);
      SEED_PRODUCTS_BASE.forEach((item) => {
        prodBatch.set(doc(db, `stores/main/products`, item.id), {
          id: item.id,
          ownerId: uid,
          name: item.name,
          category: item.category,
          price: item.price,
          available: item.available,
          images: item.images,
          description: item.description ?? '',
          options: item.options ?? '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await prodBatch.commit();
      setIsSeededInCloud(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, metaDocPath);
    } finally {
      setSeedingCloud(false);
    }
  }, [uid]);

  /** Saves the WhatsApp number and contact email the shop reads live. */
  const saveSettings = useCallback(
    async (draft: StoreSettings) => {
      if (!uid) throw new Error('Sign in to save settings.');
      const whatsapp = normalizeWhatsApp(draft.whatsapp);
      const email = draft.email.trim();
      if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
      assertOnline();
      const path = 'stores/main/settings/site';
      try {
        await setDoc(doc(db, 'stores/main/settings', 'site'), { ownerId: uid, whatsapp, email, updatedAt: serverTimestamp() });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid]
  );

  const addCategory = useCallback(
    async (rawName: string, image: string): Promise<Category> => {
      const name = rawName.trim();
      if (
        name.length < VALIDATION_LIMITS.MIN_CATEGORY_LENGTH ||
        name.length > VALIDATION_LIMITS.MAX_CATEGORY_LENGTH
      ) {
        throw new Error(`Category name must be between 1 and ${VALIDATION_LIMITS.MAX_CATEGORY_LENGTH} characters.`);
      }

      const existing = categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        throw new Error(`Category "${existing.name}" already exists.`);
      }
      if (!image) throw new Error('Add a category image.');

      const catId = validateId(makeSlugId('cat', name), 'categoryId');

      if (!uid) {
        const created: Category = {
          id: catId,
          ownerId: 'local_preview',
          name,
          image,
          createdAtMs: Date.now(),
        };
        setCategories((prev) => [...prev, created]);
        return created;
      }

      const colPath = `stores/main/categories`;
      assertOnline();
      try {
        await setDoc(doc(db, colPath, catId), {
          id: catId,
          ownerId: uid,
          name,
          image,
          createdAt: serverTimestamp(),
        });
        return {
          id: catId,
          ownerId: uid,
          name,
          image,
          createdAtMs: Date.now(),
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${colPath}/${catId}`);
      }
    },
    [categories, uid]
  );

  const deleteCategory = useCallback(
    async (category: Category, moveTo: string, deleteProducts = false) => {
      const safeId = validateId(category.id, 'categoryId');
      const inCategory = products.filter((p) => p.category === category.name);
      const toDelete = deleteProducts ? inCategory : [];
      const toMove = !deleteProducts && moveTo ? inCategory : [];
      if (!uid) {
        setProducts((prev) =>
          prev
            .filter((p) => !toDelete.some((d) => d.id === p.id))
            .map((p) => (toMove.some((m) => m.id === p.id) ? { ...p, category: moveTo } : p)),
        );
        setCategories((prev) => prev.filter((c) => c.id !== safeId));
        return;
      }
      assertOnline();
      try {
        // Firestore allows at most 500 writes per batch, so work in chunks and delete the category last.
        const writes: Array<(b: ReturnType<typeof writeBatch>) => void> = [
          ...toDelete.map((p) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, `stores/main/products`, p.id))),
          ...toMove.map((p) => (b: ReturnType<typeof writeBatch>) => b.update(doc(db, `stores/main/products`, p.id), { category: moveTo, updatedAt: serverTimestamp() })),
        ];
        for (let i = 0; i < writes.length; i += 400) {
          const chunk = writeBatch(db);
          writes.slice(i, i + 400).forEach((w) => w(chunk));
          await chunk.commit();
        }
        await deleteDoc(doc(db, `stores/main/categories`, safeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `stores/main/categories/${safeId}`);
      }
    },
    [products, uid]
  );

  const setCategoryImage = useCallback(
    async (categoryId: string, image: string) => {
      const safeId = validateId(categoryId, 'categoryId');
      if (!uid) {
        setCategories((prev) => prev.map((c) => (c.id === safeId ? { ...c, image } : c)));
        return;
      }
      assertOnline();
      try {
        await updateDoc(doc(db, `stores/main/categories`, safeId), { image });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/main/categories/${safeId}`);
      }
    },
    [uid]
  );

  const addProduct = useCallback(
    async (draft: ProductDraft) => {
      const validated = validateProductDraft(draft);
      const prodId = validateId(makeSlugId('prod', validated.name), 'productId');

      if (!uid) {
        const now = Date.now();
        const newProd: Product = {
          id: prodId,
          ownerId: 'local_preview',
          ...validated,
          available: true,
          createdAtMs: now,
          updatedAtMs: now,
        };
        setProducts((prev) => [...prev, newProd]);
        return;
      }

      assertOnline();
      const colPath = `stores/main/products`;
      try {
        await setDoc(doc(db, colPath, prodId), {
          id: prodId,
          ownerId: uid,
          name: validated.name,
          category: validated.category,
          price: validated.price,
          available: true,
          bestseller: validated.bestseller,
          images: validated.images,
          description: validated.description,
          options: validated.options,
          giftPrice: validated.giftPrice,
          shippingPrice: validated.shippingPrice,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${colPath}/${prodId}`);
      }
    },
    [uid]
  );

  const updateProduct = useCallback(
    async (productId: string, draft: ProductDraft) => {
      const safeId = validateId(productId, 'productId');
      const validated = validateProductDraft(draft);

      if (!uid) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === safeId
              ? {
                  ...p,
                  ...validated,
                  updatedAtMs: Date.now(),
                }
              : p
          )
        );
        return;
      }

      assertOnline();
      const docPath = `stores/main/products/${safeId}`;
      try {
        await updateDoc(doc(db, `stores/main/products`, safeId), {
          name: validated.name,
          category: validated.category,
          price: validated.price,
          bestseller: validated.bestseller,
          images: validated.images,
          description: validated.description,
          options: validated.options,
          giftPrice: validated.giftPrice,
          shippingPrice: validated.shippingPrice,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    },
    [uid]
  );

  const toggleProductAvailability = useCallback(
    async (product: Product) => {
      const safeId = validateId(product.id, 'productId');
      const nextAvailable = !product.available;

      if (!uid) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === safeId ? { ...p, available: nextAvailable, updatedAtMs: Date.now() } : p
          )
        );
        return;
      }

      assertOnline();
      const docPath = `stores/main/products/${safeId}`;
      try {
        await updateDoc(doc(db, `stores/main/products`, safeId), {
          available: nextAvailable,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    },
    [uid]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      const safeId = validateId(productId, 'productId');

      if (!uid) {
        setProducts((prev) => prev.filter((p) => p.id !== safeId));
        return;
      }

      assertOnline();
      const docPath = `stores/main/products/${safeId}`;
      try {
        await deleteDoc(doc(db, `stores/main/products`, safeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    },
    [uid]
  );

  const reviews: Review[] = reviewRows.map((r) => ({ ...r, email: reviewEmails[r.id] ?? '' }));

  const validateReviewDraft = (draft: ReviewDraft) => {
    const name = draft.name.trim();
    const text = draft.text.trim();
    const email = draft.email.trim();
    const rating = Math.round(Number(draft.rating));
    if (!draft.productId) throw new Error('Choose which product this review is for.');
    if (!name || name.length > VALIDATION_LIMITS.MAX_REVIEW_NAME) throw new Error(`Name must be between 1 and ${VALIDATION_LIMITS.MAX_REVIEW_NAME} characters.`);
    if (!text || text.length > VALIDATION_LIMITS.MAX_REVIEW_TEXT) throw new Error(`Review must be between 1 and ${VALIDATION_LIMITS.MAX_REVIEW_TEXT} characters.`);
    if (!(rating >= 1 && rating <= 5)) throw new Error('Pick a rating from 1 to 5 stars.');
    if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address or leave it empty.');
    return { name, text, email, rating, city: draft.city.trim().slice(0, 60), productId: draft.productId, productName: draft.productName.trim().slice(0, 180) };
  };

  const addReview = useCallback(
    async (draft: ReviewDraft) => {
      const v = validateReviewDraft(draft);
      const id = validateId(`rev_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, 'reviewId');
      if (!uid) {
        setReviewRows((prev) => [{ id, productId: v.productId, productName: v.productName, name: v.name, rating: v.rating, text: v.text, city: v.city, visible: draft.visible, verified: draft.verified, source: 'admin', createdAtMs: Date.now() }, ...prev]);
        setReviewEmails((prev) => ({ ...prev, [id]: v.email }));
        return;
      }
      assertOnline();
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'stores/main/reviews', id), {
          productId: v.productId,
          productName: v.productName,
          name: v.name,
          rating: v.rating,
          text: v.text,
          city: v.city,
          visible: draft.visible,
          verified: draft.verified,
          source: 'admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (v.email) batch.set(doc(db, 'stores/main/reviewContacts', id), { reviewId: id, email: v.email, createdAt: serverTimestamp() });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `stores/main/reviews/${id}`);
      }
    },
    [uid]
  );

  const updateReview = useCallback(
    async (reviewId: string, draft: ReviewDraft) => {
      const id = validateId(reviewId, 'reviewId');
      const v = validateReviewDraft(draft);
      if (!uid) {
        setReviewRows((prev) => prev.map((r) => (r.id === id ? { ...r, productId: v.productId, productName: v.productName, name: v.name, rating: v.rating, text: v.text, city: v.city, visible: draft.visible, verified: draft.verified } : r)));
        setReviewEmails((prev) => ({ ...prev, [id]: v.email }));
        return;
      }
      assertOnline();
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'stores/main/reviews', id), {
          productId: v.productId,
          productName: v.productName,
          name: v.name,
          rating: v.rating,
          text: v.text,
          city: v.city,
          visible: draft.visible,
          verified: draft.verified,
          updatedAt: serverTimestamp(),
        });
        if (v.email) batch.set(doc(db, 'stores/main/reviewContacts', id), { reviewId: id, email: v.email, createdAt: serverTimestamp() }, { merge: true });
        else if (reviewEmails[id]) batch.delete(doc(db, 'stores/main/reviewContacts', id));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/main/reviews/${id}`);
      }
    },
    [uid, reviewEmails]
  );

  const setReviewVisible = useCallback(
    async (review: Review, visible: boolean) => {
      const id = validateId(review.id, 'reviewId');
      if (!uid) {
        setReviewRows((prev) => prev.map((r) => (r.id === id ? { ...r, visible } : r)));
        return;
      }
      assertOnline();
      try {
        await updateDoc(doc(db, 'stores/main/reviews', id), { visible, updatedAt: serverTimestamp() });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/main/reviews/${id}`);
      }
    },
    [uid]
  );

  const deleteReview = useCallback(
    async (review: Review) => {
      const id = validateId(review.id, 'reviewId');
      if (!uid) {
        setReviewRows((prev) => prev.filter((r) => r.id !== id));
        return;
      }
      assertOnline();
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'stores/main/reviews', id));
        batch.delete(doc(db, 'stores/main/reviewContacts', id));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `stores/main/reviews/${id}`);
      }
    },
    [uid]
  );

  return {
    authReady,
    user,
    access,
    isCloudMode: Boolean(uid),
    loadingCloud,
    isSeededInCloud,
    seedingCloud,
    authError,
    products,
    categories,
    reviews,
    addReview,
    updateReview,
    setReviewVisible,
    deleteReview,
    settings,
    settingsLoaded,
    saveSettings,
    signInWithPassword,
    sendPasswordReset,
    sendVerification,
    refreshVerification,
    signOutUser,
    seedStarterCatalog,
    addCategory,
    deleteCategory,
    setCategoryImage,
    addProduct,
    updateProduct,
    toggleProductAvailability,
    deleteProduct,
  };
}
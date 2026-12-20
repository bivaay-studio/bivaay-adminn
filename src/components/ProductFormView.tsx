import React, { useEffect, useState } from 'react';
import { uploadImage } from '../lib/imageUtils';
import { Category, DEFAULT_GIFT_PRICE, DEFAULT_SHIPPING_PRICE, Product, ProductDraft, VALIDATION_LIMITS } from '../types';
import { ImageCropper, PRODUCT_ASPECT } from './ImageCropper';
import { SafeImage } from './SafeImage';
import { OptionsEditor, OptionRow, optionsError, parseOptions, serializeOptions } from './OptionsEditor';
import { CategoryCreator, Loader, Modal, Notice, friendly } from './ui';
import { Icon } from './Icon';

interface ProductFormViewProps {
  editingProduct: Product | null;
  categories: Category[];
  onCreateCategory: (name: string, image: string) => Promise<Category>;
  onSaveProduct: (draft: ProductDraft, editingId?: string) => Promise<void>;
  onCancel: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}

const feeOk = (v: string) => v.trim() !== '' && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= VALIDATION_LIMITS.MAX_FEE;

export const ProductFormView: React.FC<ProductFormViewProps> = ({
  editingProduct,
  categories,
  onCreateCategory,
  onSaveProduct,
  onCancel,
  onNotify,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || '');
  const [price, setPrice] = useState('');
  const [giftPrice, setGiftPrice] = useState(String(DEFAULT_GIFT_PRICE));
  const [shippingPrice, setShippingPrice] = useState(String(DEFAULT_SHIPPING_PRICE));
  const [description, setDescription] = useState('');
  const [bestseller, setBestseller] = useState(false);
  const [rows, setRows] = useState<OptionRow[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [images, setImages] = useState<[string, string, string]>(['', '', '']);
  const [showNewCatRow, setShowNewCatRow] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [crop, setCrop] = useState<{ slot: 0 | 1 | 2; file: File } | null>(null);

  useEffect(() => {
    if (editingProduct) {
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setPrice(String(editingProduct.price));
      setGiftPrice(String(editingProduct.giftPrice));
      setShippingPrice(String(editingProduct.shippingPrice));
      setDescription(editingProduct.description ?? '');
      setBestseller(!!editingProduct.bestseller);
      setRows(parseOptions(editingProduct.options));
      setImages([
        editingProduct.images[0] || '',
        editingProduct.images[1] || '',
        editingProduct.images[2] || '',
      ]);
    } else {
      setName('');
      setCategory(categories[0]?.name || '');
      setPrice('');
      setGiftPrice(String(DEFAULT_GIFT_PRICE));
      setShippingPrice(String(DEFAULT_SHIPPING_PRICE));
      setDescription('');
      setBestseller(false);
      setRows([]);
      setImages(['', '', '']);
    }
    setShowNewCatRow(false);
    setImgError(null);
    setFormError(null);
  }, [editingProduct]);

  useEffect(() => {
    if (!category && categories[0]) setCategory(categories[0].name);
  }, [categories, category]);

  const snapshot = (n: string, c: string, p: string, d: string, r: OptionRow[], i: string[]) =>
    JSON.stringify([n.trim(), c, Number(p), d.trim(), serializeOptions(r, p), i.filter(Boolean)]);
  const unchanged = !!editingProduct && bestseller === !!editingProduct.bestseller
    && Number(giftPrice) === editingProduct.giftPrice && Number(shippingPrice) === editingProduct.shippingPrice && snapshot(name, category, price, description, rows, images) ===
    snapshot(editingProduct.name, editingProduct.category, String(editingProduct.price), editingProduct.description ?? '', parseOptions(editingProduct.options), editingProduct.images);

  // A picked photo opens the crop dialog first; only the cropped result is uploaded and kept.
  const handleImageUpload = (slot: 0 | 1 | 2, file?: File | null) => {
    if (file) setCrop({ slot, file });
  };

  const applyCropped = async (slot: 0 | 1 | 2, cropped: File) => {
    const url = await uploadImage(cropped);
    setImages((prev) => {
      const next: [string, string, string] = [...prev] as [string, string, string];
      next[slot] = url;
      return next;
    });
    setImgError(null);
    setCrop(null);
  };

  const handleRemoveImage = (slot: 0 | 1 | 2) => {
    setImages((prev) => {
      const next: [string, string, string] = [...prev] as [string, string, string];
      next[slot] = '';
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSaveProduct(
        { name: name.trim(), category: category.trim(), price: Number(price), bestseller, images: images.filter(Boolean), description, options: serializeOptions(rows, price), giftPrice: Number(giftPrice), shippingPrice: Number(shippingPrice) },
        editingProduct?.id
      );
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || unchanged) return;
    const problem = !name.trim() ? 'Enter a product name.'
      : !images[0] ? 'Please upload at least 1 Main Product Image.'
      : !(Number(price) >= VALIDATION_LIMITS.MIN_PRICE) ? 'Please enter a valid price of ₹1 or more.'
      : !category.trim() ? 'Please select or create a category.'
      : !feeOk(giftPrice) ? `Gift price must be a whole number from ₹0 to ₹${VALIDATION_LIMITS.MAX_FEE}.`
      : !feeOk(shippingPrice) ? `Shipping price must be a whole number from ₹0 to ₹${VALIDATION_LIMITS.MAX_FEE}.`
      : optionsError(rows, price);
    setFormError(problem || null);
    if (problem) return onNotify(problem, true);
    if (editingProduct) setConfirming(true);
    else void save();
  };

  const slotLabels = [
    { idx: 0 as const, title: 'Main Image *', primary: true },
    { idx: 1 as const, title: 'Additional 1 (Optional)', primary: false },
    { idx: 2 as const, title: 'Additional 2 (Optional)', primary: false },
  ];

  return (
    <section className="max-w-2xl w-full flex flex-col gap-6">
      <div className="flex items-center justify-between border-b border-outline pb-4">
        <div className="min-w-0">
          <h2 title={name} className="font-headline text-title-lg text-primary break-words line-clamp-2">
            {editingProduct ? `Edit Product — ${editingProduct.name}` : 'Add New Product'}
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Sirf zaroori details bharein — simple aur fast.
          </p>
        </div>
      </div>

      {editingProduct && !editingProduct.available && <Notice>This product is Out of Stock.</Notice>}

      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-6 border border-outline rounded-md p-4 sm:p-8 bg-surface"
      >
        {/* 1. Product Name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="prod-name" className="font-label text-label-lg text-on-surface">
            Product Name <span className="text-secondary">*</span>
          </label>
          <input
            id="prod-name"
            type="text"
            required
            maxLength={VALIDATION_LIMITS.MAX_NAME_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Resin Ocean Art"
            className="rounded-md bg-surface border border-outline px-4 py-2.5 font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <span className="-mt-5 self-end font-label text-label-sm text-on-surface-muted">{name.length}/{VALIDATION_LIMITS.MAX_NAME_LENGTH}</span>

        {/* 2. Category */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="prod-category" className="font-label text-label-lg text-on-surface">
              Category <span className="text-secondary">*</span>
            </label>
            <button
              type="button"
              onClick={() => setShowNewCatRow((prev) => !prev)}
              className="font-label text-label-sm text-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              + Create New Category
            </button>
          </div>
          <select
            id="prod-category"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md bg-surface border border-outline px-4 py-2.5 font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            {categories.length === 0 && <option value="">Select a category</option>}
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>

          {showNewCatRow && (
            <CategoryCreator
              onCreate={onCreateCategory}
              onDone={(created) => {
                setCategory(created);
                setShowNewCatRow(false);
                onNotify(`Category "${created}" added.`);
              }}
            />
          )}
        </div>

        {/* 3. Price */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="prod-price" className="font-label text-label-lg text-on-surface">
            Price (₹) <span className="text-secondary">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-body text-body-md text-on-surface-muted">
              ₹
            </span>
            <input
              id="prod-price"
              type="number"
              min={VALIDATION_LIMITS.MIN_PRICE}
              max={VALIDATION_LIMITS.MAX_PRICE}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="799"
              className="w-full pl-9 pr-4 py-2.5 rounded-md bg-surface border border-outline num text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* 3b. Gift + Shipping price for this product (shown in the shop's cart) */}
        <div className="flex flex-col gap-3 rounded-md border border-outline bg-surface-container-low p-4">
          <div className="flex flex-col">
            <span className="font-label text-label-lg text-on-surface">Gift &amp; shipping for this product</span>
            <span className="font-body text-body-sm text-on-surface-muted">The shop adds these in the cart when a customer buys this product. Enter 0 for free.</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-gift" className="font-label text-label-lg text-on-surface">
              Gift price (₹) <span className="text-secondary">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-body text-body-md text-on-surface-muted">₹</span>
              <input
                id="prod-gift"
                type="number"
                min={0}
                max={VALIDATION_LIMITS.MAX_FEE}
                step={1}
                required
                value={giftPrice}
                onChange={(e) => setGiftPrice(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-md bg-surface border border-outline num text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            <span className="font-body text-body-sm text-on-surface-muted">Bivaay ribbon wrap + handwritten card. Charged only if the customer ticks it.</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-shipping" className="font-label text-label-lg text-on-surface">
              Shipping price (₹) <span className="text-secondary">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-body text-body-md text-on-surface-muted">₹</span>
              <input
                id="prod-shipping"
                type="number"
                min={0}
                max={VALIDATION_LIMITS.MAX_FEE}
                step={1}
                required
                value={shippingPrice}
                onChange={(e) => setShippingPrice(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-md bg-surface border border-outline num text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            <span className="font-body text-body-sm text-on-surface-muted">Charged once for this product, whatever the quantity.</span>
          </div>
          </div>
        </div>

        {/* 4. Product Images (Max 3) */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-label text-label-lg text-on-surface">
              Product Images <span className="text-secondary">*</span>
            </span>
            <span className="font-body text-body-sm text-on-surface-muted">
              1 Main (required) + up to 2 Additional. Each photo is cropped to the shop frame.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {slotLabels.map(({ idx, title, primary }) => {
              const src = images[idx];
              const inputId = `product-img-file-${idx}`;
              return (
                <div
                  key={idx}
                  className="border border-outline rounded-md p-2.5 flex flex-col gap-2 bg-surface-container-low"
                >
                  <span
                    className={`font-label text-label-sm ${
                      primary ? 'text-primary' : 'text-on-surface-muted'
                    }`}
                  >
                    {title}
                  </span>
                  <div style={{ aspectRatio: PRODUCT_ASPECT }} className="rounded-sm overflow-hidden bg-surface border border-outline flex items-center justify-center relative">
                    {src ? (
                      <SafeImage
                        src={src}
                        alt={`Product preview ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <label
                        htmlFor={inputId}
                        className="cursor-pointer flex flex-col items-center gap-1.5 text-on-surface-muted hover:text-primary p-3 text-center w-full h-full justify-center"
                      >
                        <Icon name="add_photo_alternate" className="text-headline-md" />
                        <span className="font-label text-label-sm">Upload</span>
                      </label>
                    )}
                  </div>
                  <input
                    id={inputId}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      handleImageUpload(idx, file);
                      e.target.value = '';
                    }}
                  />
                  {src && (
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={inputId}
                        className="cursor-pointer font-label text-label-sm text-primary hover:underline"
                      >
                        Replace
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        className="font-label text-label-sm text-secondary hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {imgError && <Notice>{imgError}</Notice>}
        </div>

        {/* Save & Cancel */}
        <label className="block space-y-1">
          <span>Short description (optional)</span>
          <input maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2" />
        </label>
        <label className="flex items-center gap-3 cursor-pointer rounded-md border border-outline bg-surface-container-low px-4 py-3">
          <input type="checkbox" checked={bestseller} onChange={(e) => setBestseller(e.target.checked)} className="w-5 h-5 shrink-0 accent-primary cursor-pointer" />
          <span className="flex flex-col">
            <span className="font-label text-label-lg">Bestseller</span>
            <span className="font-body text-body-sm text-on-surface-muted">Tick to show this product on the shop's Home page. Every product is always in Shop All.</span>
          </span>
        </label>
        <OptionsEditor rows={rows} price={price} onRows={setRows} onPrice={setPrice} />

        {formError && <Notice>{formError}</Notice>}
        {unchanged && <p className="font-body text-body-sm text-on-surface-muted">No changes yet, so there is nothing to save.</p>}

        <div className="flex items-center gap-4 pt-4 border-t border-outline">
          <button
            type="submit"
            disabled={saving || unchanged}
            className="px-8 py-2.5 rounded-full bg-primary text-on-primary font-label text-label-lg hover:bg-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Save Product'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="px-8 py-2.5 rounded-full border border-outline text-on-surface font-label text-label-lg hover:border-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </form>
      {crop && (
        <ImageCropper
          file={crop.file}
          shape="rect"
          title="Crop product photo"
          onCancel={() => setCrop(null)}
          onConfirm={(cropped) => applyCropped(crop.slot, cropped)}
        />
      )}
      {confirming && (
        <Modal title="Save changes?" confirmLabel="Yes, save" busy={saving} onConfirm={save} onCancel={() => setConfirming(false)}>
          <p>Update &ldquo;{name}&rdquo; with your changes?</p>
          {editingProduct && !editingProduct.available && <p className="font-semibold text-red-700">This product is Out of Stock.</p>}
        </Modal>
      )}
      {saving && <Loader overlay label="Saving..." />}
    </section>
  );
};

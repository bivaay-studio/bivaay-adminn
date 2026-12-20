import { useMemo, useState } from 'react';
import { uploadImage } from '../lib/imageUtils';
import { Category, Product } from '../types';
import { ImageCropper } from './ImageCropper';
import { SafeImage } from './SafeImage';
import { CategoryCreator, Modal, friendly } from './ui';

interface Props {
  categories: Category[];
  products: Product[];
  onCreateCategory: (name: string, image: string) => Promise<Category>;
  onSetImage: (id: string, image: string) => Promise<void>;
  onDeleteCategory: (category: Category, moveTo: string, deleteProducts?: boolean) => Promise<void>;
  onNotify: (msg: string, error?: boolean) => void;
}

export const CategoriesView = ({ categories, products, onCreateCategory, onSetImage, onDeleteCategory, onNotify }: Props) => {
  const [target, setTarget] = useState<Category | null>(null);
  // ask = "delete the products too?"; sure = final confirm for deleting category + products; move = pick another category.
  const [step, setStep] = useState<'ask' | 'sure' | 'move'>('ask');
  const [moveTo, setMoveTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [cropFor, setCropFor] = useState<{ cat: Category; file: File } | null>(null);
  // Newest first by default, so a category you just created is at the top.
  const [order, setOrder] = useState<'newest' | 'oldest'>('newest');

  const sorted = useMemo(
    () =>
      [...categories].sort((a, b) =>
        order === 'newest'
          ? b.createdAtMs - a.createdAtMs || a.name.localeCompare(b.name)
          : a.createdAtMs - b.createdAtMs || a.name.localeCompare(b.name),
      ),
    [categories, order],
  );

  const countOf = (name: string) => products.filter((p) => p.category === name).length;
  const others = categories.filter((c) => c.id !== target?.id);
  const count = target ? countOf(target.name) : 0;
  const destination = moveTo || others[0]?.name || '';

  const close = () => {
    setTarget(null);
    setStep('ask');
    setMoveTo('');
  };

  const confirm = async () => {
    if (!target) return;
    // Products inside: first ask whether to delete them too.
    if (count && step === 'ask') return setStep('sure');
    if (count && step === 'move' && !destination) {
      onNotify('Create another category first, so these products have somewhere to go.', true);
      return close();
    }
    setBusy(true);
    try {
      if (count && step === 'sure') {
        await onDeleteCategory(target, '', true);
        onNotify(`Category "${target.name}" and its ${count} product(s) deleted.`);
      } else {
        await onDeleteCategory(target, count ? destination : '', false);
        onNotify(count ? `Category "${target.name}" deleted. ${count} product(s) moved to "${destination}".` : `Category "${target.name}" deleted.`);
      }
      close();
    } catch (err) {
      onNotify(friendly(err), true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex w-full max-w-2xl flex-col gap-6">
      <CategoryCreator onCreate={onCreateCategory} onDone={(name) => onNotify(`Category "${name}" created.`)} />
      <div className="flex items-center justify-between gap-3">
        <p className="font-label text-label-lg text-on-surface-muted">{categories.length} {categories.length === 1 ? 'category' : 'categories'}</p>
        <label className="flex items-center gap-2 font-label text-label-lg">
          <span className="whitespace-nowrap">Sort by:</span>
          <select aria-label="Sort categories" value={order} onChange={(e) => setOrder(e.target.value as 'newest' | 'oldest')} className="rounded-full border border-outline bg-surface px-4 py-2 font-body text-body-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary">
            <option value="newest">Newest to Oldest</option>
            <option value="oldest">Oldest to Newest</option>
          </select>
        </label>
      </div>
      <div className="divide-y divide-outline rounded-md border border-outline">
        {categories.length === 0 && <p className="p-6 text-center">Abhi koi category nahi hai.</p>}
        {sorted.map((cat) => (
          <div key={cat.id} className="flex items-center gap-3 p-4">
            <label className="shrink-0 cursor-pointer text-center">
              <SafeImage key={cat.image} src={cat.image} alt={cat.name} className="h-14 w-14 rounded-full object-cover" />
              <span className="font-label text-label-sm text-primary underline">{cat.image ? 'Change' : 'Add image'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) setCropFor({ cat, file });
              }} />
            </label>
            <div className="min-w-0 flex-1">
              <p className="break-words font-title text-title-md">{cat.name}</p>
              <p className="font-label text-label-sm text-on-surface-muted">{countOf(cat.name)} products</p>
            </div>
            <button type="button" onClick={() => setTarget(cat)} className="shrink-0 cursor-pointer rounded-full border border-red-600 px-3 py-1.5 font-label text-label-sm text-red-600">Delete</button>
          </div>
        ))}
      </div>
      {cropFor && (
        <ImageCropper
          file={cropFor.file}
          shape="circle"
          title={`Crop image for "${cropFor.cat.name}"`}
          onCancel={() => setCropFor(null)}
          onConfirm={async (cropped) => {
            await onSetImage(cropFor.cat.id, await uploadImage(cropped));
            setCropFor(null);
            onNotify('Category image saved.');
          }}
        />
      )}
      {target && !count && (
        <Modal danger busy={busy} title="Delete category?" confirmLabel="Delete category" onConfirm={confirm} onCancel={close}>
          <p>Are you sure you want to delete &ldquo;{target.name}&rdquo;?</p>
        </Modal>
      )}
      {target && count > 0 && step === 'ask' && (
        <Modal
          danger
          busy={busy}
          title="This category has products"
          confirmLabel="Yes, delete them"
          secondaryLabel={others.length ? 'No, move them' : undefined}
          onSecondary={() => setStep('move')}
          onConfirm={confirm}
          onCancel={close}
        >
          <p className="font-semibold text-red-700">{count} product(s) are in &ldquo;{target.name}&rdquo;.</p>
          <p>Do you want to delete these products too?</p>
          {!others.length && <p className="font-body text-body-sm text-on-surface-muted">This is your only category, so the products cannot be moved. Create another category first if you want to keep them.</p>}
        </Modal>
      )}
      {target && count > 0 && step === 'sure' && (
        <Modal danger busy={busy} title="Are you sure?" confirmLabel="Yes, delete everything" onConfirm={confirm} onCancel={close}>
          <p>
            This will permanently delete the category &ldquo;{target.name}&rdquo; and its <strong>{count} product(s)</strong>. This cannot be undone.
          </p>
        </Modal>
      )}
      {target && count > 0 && step === 'move' && (
        <Modal danger busy={busy} title="Move products" confirmLabel="Move & delete category" onConfirm={confirm} onCancel={close}>
          <p>The {count} product(s) in &ldquo;{target.name}&rdquo; will be kept and moved.</p>
          <label className="flex flex-col gap-1">
            Move them to
            <select value={destination} onChange={(e) => setMoveTo(e.target.value)} className="rounded-md border border-outline p-2">
              {others.map((c) => <option key={c.id}>{c.name}</option>)}
            </select>
          </label>
        </Modal>
      )}
    </section>
  );
};

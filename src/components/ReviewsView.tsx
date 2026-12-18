import { useMemo, useState } from 'react';
import { Product, Review, ReviewDraft, VALIDATION_LIMITS } from '../types';
import { Modal, Notice, friendly } from './ui';
import { Icon } from './Icon';

interface Props {
  reviews: Review[];
  products: Product[];
  /** Reviews posted after this time get a "New" chip. */
  seenBeforeMs: number;
  onAdd: (draft: ReviewDraft) => Promise<void>;
  onUpdate: (id: string, draft: ReviewDraft) => Promise<void>;
  onSetVisible: (review: Review, visible: boolean) => Promise<void>;
  onDelete: (review: Review) => Promise<void>;
  onNotify: (msg: string, error?: boolean) => void;
}

const SORTS: Record<string, { label: string; compare: (a: Review, b: Review) => number }> = {
  newest: { label: 'Newest first', compare: (a, b) => b.createdAtMs - a.createdAtMs },
  oldest: { label: 'Oldest first', compare: (a, b) => a.createdAtMs - b.createdAtMs },
  high: { label: 'Highest rating', compare: (a, b) => b.rating - a.rating || b.createdAtMs - a.createdAtMs },
  low: { label: 'Lowest rating', compare: (a, b) => a.rating - b.rating || b.createdAtMs - a.createdAtMs },
};

const PAGE_SIZE = 10;
const GOLD = 'text-antique-gold';

const dateOf = (ms: number) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const Stars = ({ value, className = 'text-title-md' }: { value: number; className?: string }) => (
  <span className="inline-flex items-center" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Icon key={n} name="star" filled={n <= value} className={`${className} ${GOLD}`} />
    ))}
  </span>
);

const StarPicker = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => (
  <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        role="radio"
        aria-checked={value === n}
        aria-label={`${n} star${n > 1 ? 's' : ''}`}
        onClick={() => onChange(n)}
        className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border bg-surface transition-colors ${n <= value ? 'border-antique-gold' : 'border-outline'}`}
      >
        <Icon name="star" className={`text-title-lg ${n <= value ? GOLD : 'text-outline-strong'}`} filled={n <= value} />
      </button>
    ))}
  </div>
);

const chip = 'inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-label-sm';
const fieldClass = 'w-full min-w-0 rounded-md border border-outline bg-surface px-3 py-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

const emptyDraft = (product?: Product): ReviewDraft => ({
  productId: product?.id ?? '',
  productName: product?.name ?? '',
  name: '',
  rating: 5, // Default rating is 5 stars; the admin can pick 1 to 5.
  text: '',
  city: '',
  email: '',
  visible: true,
  verified: true,
});

export const ReviewsView = ({ reviews, products, seenBeforeMs, onAdd, onUpdate, onSetVisible, onDelete, onNotify }: Props) => {
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Review | null>(null);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Review | null>(null);
  const [deleting, setDeleting] = useState(false);

  const total = reviews.length;
  const visibleCount = reviews.filter((r) => r.visible).length;
  const average = total ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : 0;
  const customerCount = reviews.filter((r) => r.source === 'customer').length;

  // Products to filter by: every product plus any product that only exists in a review (deleted later).
  const productOptions = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => map.set(p.id, p.name));
    reviews.forEach((r) => {
      if (!map.has(r.productId)) map.set(r.productId, r.productName || r.productId);
    });
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [products, reviews]);

  const liveIds = useMemo(() => new Set(products.map((p) => p.id)), [products]);

  // Product list for the Add / Edit form: only products that still exist.
  // When editing an old review whose product was deleted, keep that one product so the field still shows it.
  const formProductOptions = useMemo(() => {
    const list: Array<[string, string]> = products.map((p) => [p.id, p.name] as [string, string]);
    if (editing && !liveIds.has(editing.productId)) list.push([editing.productId, `${editing.productName || editing.productId} (deleted product)`]);
    return list.sort((a, b) => a[1].localeCompare(b[1]));
  }, [products, liveIds, editing]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews
      .filter((r) => {
        if (productFilter !== 'all' && r.productId !== productFilter) return false;
        if (statusFilter === 'visible' && !r.visible) return false;
        if (statusFilter === 'hidden' && r.visible) return false;
        if (sourceFilter !== 'all' && r.source !== sourceFilter) return false;
        if (q && ![r.name, r.text, r.email, r.productName, r.city].some((v) => v.toLowerCase().includes(q))) return false;
        return true;
      })
      .sort(SORTS[sort].compare);
  }, [reviews, search, productFilter, statusFilter, sourceFilter, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const openAdd = () => {
    setEditing(null);
    setDraft(emptyDraft(products.find((p) => productFilter === p.id)));
    setFormError('');
  };
  const openEdit = (r: Review) => {
    setEditing(r);
    setDraft({ productId: r.productId, productName: r.productName, name: r.name, rating: r.rating, text: r.text, city: r.city, email: r.email, visible: r.visible, verified: r.verified });
    setFormError('');
  };
  const closeForm = () => {
    setDraft(null);
    setEditing(null);
    setFormError('');
  };

  // Editing an existing review with nothing changed: Save stays disabled, like the product form.
  const unchanged =
    !!editing &&
    !!draft &&
    draft.productId === editing.productId &&
    draft.name.trim() === editing.name.trim() &&
    draft.text.trim() === editing.text.trim() &&
    draft.city.trim() === editing.city.trim() &&
    draft.email.trim() === editing.email.trim() &&
    draft.rating === editing.rating &&
    draft.visible === editing.visible &&
    draft.verified === editing.verified;

  const save = async () => {
    if (!draft || unchanged) return;
    if (!editing && !liveIds.has(draft.productId)) {
      setFormError('Choose a product that still exists.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await onUpdate(editing.id, draft);
        onNotify('Review updated.');
      } else {
        await onAdd(draft);
        onNotify('Review added.');
      }
      closeForm();
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (r: Review) => {
    try {
      await onSetVisible(r, !r.visible);
      onNotify(r.visible ? 'Review hidden from the shop.' : 'Review is now shown in the shop.');
    } catch (err) {
      onNotify(friendly(err), true);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await onDelete(toDelete);
      onNotify('Review deleted.');
    } catch (err) {
      onNotify(friendly(err), true);
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <section className="flex flex-col gap-6">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Total reviews', String(total)],
          ['Average rating', total ? average.toFixed(1) : '–'],
          ['Shown in shop', String(visibleCount)],
          ['From customers', String(customerCount)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 rounded-md border border-outline bg-surface-container-low p-4">
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted">{label}</span>
            <span className="font-headline text-headline-md text-primary">{value}</span>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => reset(() => setSearch(e.target.value))}
              placeholder="Search name, email, review text..."
              aria-label="Search reviews"
              className="w-full rounded-full border border-outline bg-surface py-2 pl-11 pr-4 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <button type="button" onClick={openAdd} className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-primary px-5 py-2.5 font-label text-label-lg text-on-primary transition-colors hover:bg-on-primary-container">
            <Icon name="add" className="text-title-md" />
            Add Review
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">
          <select aria-label="Filter by product" value={productFilter} onChange={(e) => reset(() => setProductFilter(e.target.value))} className="col-span-2 min-w-0 rounded-full border border-outline bg-surface px-4 py-2 md:max-w-xs">
            <option value="all">All products</option>
            {productOptions.map(([id, name]) => <option key={id} value={id}>{liveIds.has(id) ? name : `${name} (deleted)`}</option>)}
          </select>
          <select aria-label="Filter by status" value={statusFilter} onChange={(e) => reset(() => setStatusFilter(e.target.value))} className="rounded-full border border-outline bg-surface px-4 py-2">
            <option value="all">All status</option>
            <option value="visible">Shown</option>
            <option value="hidden">Hidden</option>
          </select>
          <select aria-label="Filter by source" value={sourceFilter} onChange={(e) => reset(() => setSourceFilter(e.target.value))} className="rounded-full border border-outline bg-surface px-4 py-2">
            <option value="all">All sources</option>
            <option value="customer">Customer</option>
            <option value="admin">Added by admin</option>
          </select>
          <select aria-label="Sort reviews" value={sort} onChange={(e) => reset(() => setSort(e.target.value))} className="col-span-2 rounded-full border border-outline bg-surface px-4 py-2 md:col-span-1">
            {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {/* List */}
      {shown.length === 0 ? (
        <div className="rounded-md border border-dashed border-outline p-10 text-center text-on-surface-muted">
          {total === 0 ? 'Abhi koi review nahi hai. "Add Review" se pehla review daalo, ya customers ke review yahin dikhenge.' : 'Koi review nahi mila.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {shown.map((r) => (
            <article key={r.id} className={`flex min-w-0 flex-col gap-3 rounded-md border bg-surface p-5 ${r.visible ? 'border-outline' : 'border-dashed border-outline-strong bg-surface-container-low'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars value={r.rating} />
                <div className="flex flex-wrap items-center gap-1.5">
                  {r.createdAtMs > seenBeforeMs && r.source === 'customer' && <span className={`${chip} bg-secondary text-on-secondary`}>New</span>}
                  <span className={`${chip} ${r.visible ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container text-on-surface-muted'}`}>{r.visible ? 'Shown' : 'Hidden'}</span>
                  {r.verified && <span className={`${chip} bg-tertiary-container text-on-tertiary-container`}>Verified</span>}
                  <span className={`${chip} border border-outline text-on-surface-muted`}>{r.source === 'customer' ? 'Customer' : 'Admin'}</span>
                </div>
              </div>

              <p className="break-words font-body text-body-md text-on-surface">&ldquo;{r.text}&rdquo;</p>

              <div className="flex flex-col gap-0.5 border-t border-outline pt-3">
                <p className="break-words font-title text-title-md text-primary">
                  {r.name}
                  {r.city && <span className="font-body text-body-sm font-normal text-on-surface-muted"> • {r.city}</span>}
                </p>
                <p className="break-words font-body text-body-sm text-on-surface-muted">
                  On <span className="font-semibold text-on-surface">{r.productName || r.productId}</span> • {dateOf(r.createdAtMs)}
                </p>
                {r.email && (
                  <a href={`mailto:${r.email}?subject=${encodeURIComponent('Your review on Bivaay Studio')}`} className="inline-flex w-fit max-w-full items-center gap-1 break-all font-body text-body-sm text-primary underline">
                    <Icon name="mail" className="text-title-md" />
                    {r.email}
                  </a>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => toggle(r)} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-outline px-4 py-1.5 font-label text-label-lg hover:border-primary hover:text-primary">
                  <Icon name={r.visible ? 'visibility_off' : 'visibility'} className="text-title-md" />
                  {r.visible ? 'Hide' : 'Show'}
                </button>
                <button type="button" onClick={() => openEdit(r)} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-outline px-4 py-1.5 font-label text-label-lg hover:border-primary hover:text-primary">
                  <Icon name="edit" className="text-title-md" />
                  Edit
                </button>
                <button type="button" onClick={() => setToDelete(r)} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-600 px-4 py-1.5 font-label text-label-lg text-red-600">
                  <Icon name="delete" className="text-title-md" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {filtered.length > PAGE_SIZE && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-2">
          <span className="w-full text-center font-body text-body-sm text-on-surface-muted">
            {(current - 1) * PAGE_SIZE + 1}-{Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length} reviews
          </span>
          <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className="cursor-pointer rounded-full border border-outline px-4 py-2 disabled:opacity-40">Prev</button>
          <span className="px-2 font-label text-label-lg">{current} / {pages}</span>
          <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className="cursor-pointer rounded-full border border-outline px-4 py-2 disabled:opacity-40">Next</button>
        </nav>
      )}

      {/* Add / edit form */}
      {draft && (
        <div role="dialog" aria-modal="true" aria-label={editing ? 'Edit review' : 'Add review'} className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/40 p-0 sm:items-center sm:p-6">
          <div className="flex max-h-[100dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-lg border border-outline bg-surface p-5 sm:max-h-[92vh] sm:rounded-lg sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-title-lg text-primary">{editing ? 'Edit review' : 'Add a review'}</h2>
              <button type="button" aria-label="Close" onClick={closeForm} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-outline">
                <Icon name="close" className="text-title-md" />
              </button>
            </div>

            <label className="flex flex-col gap-1 font-label text-label-lg">
              Product *
              <select
                value={draft.productId}
                onChange={(e) => {
                  const picked = products.find((p) => p.id === e.target.value);
                  setDraft({ ...draft, productId: e.target.value, productName: picked?.name ?? (editing && editing.productId === e.target.value ? editing.productName : '') });
                }}
                className={fieldClass}
              >
                <option value="">Choose a product...</option>
                {formProductOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg">Rating (default 5 stars)</span>
              <StarPicker value={draft.rating} onChange={(rating) => setDraft({ ...draft, rating })} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 font-label text-label-lg">
                Customer name *
                <input value={draft.name} maxLength={VALIDATION_LIMITS.MAX_REVIEW_NAME} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Ananya Verma" className={fieldClass} />
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg">
                City (optional)
                <input value={draft.city} maxLength={60} onChange={(e) => setDraft({ ...draft, city: e.target.value })} placeholder="e.g. Jaipur" className={fieldClass} />
              </label>
            </div>

            <label className="flex flex-col gap-1 font-label text-label-lg">
              Email (private, only you see it)
              <input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="customer@email.com" className={fieldClass} />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-lg">
              Review *
              <textarea value={draft.text} maxLength={VALIDATION_LIMITS.MAX_REVIEW_TEXT} rows={4} onChange={(e) => setDraft({ ...draft, text: e.target.value })} placeholder="Gift kaisa laga? Quality, packaging, sab batao..." className={`${fieldClass} resize-y`} />
              <span className="self-end font-body text-body-sm font-normal text-on-surface-muted">{draft.text.length}/{VALIDATION_LIMITS.MAX_REVIEW_TEXT}</span>
            </label>

            <div className="flex flex-col gap-2 rounded-md border border-outline bg-surface-container-low p-3">
              <label className="flex cursor-pointer items-center gap-2.5 font-label text-label-lg">
                <input type="checkbox" checked={draft.visible} onChange={(e) => setDraft({ ...draft, visible: e.target.checked })} className="h-5 w-5 accent-primary" />
                Show this review in the shop
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 font-label text-label-lg">
                <input type="checkbox" checked={draft.verified} onChange={(e) => setDraft({ ...draft, verified: e.target.checked })} className="h-5 w-5 accent-primary" />
                Show the &ldquo;Verified&rdquo; badge
              </label>
            </div>

            {formError && <Notice>{formError}</Notice>}
            {unchanged && <p className="font-body text-body-sm text-on-surface-muted">No changes yet, so there is nothing to save.</p>}

            <div className="flex justify-end gap-3">
              <button type="button" disabled={saving} onClick={closeForm} className="cursor-pointer rounded-full border border-outline px-5 py-2 font-label text-label-lg">Cancel</button>
              <button type="button" disabled={saving || unchanged} onClick={save} className="cursor-pointer rounded-full bg-primary px-6 py-2 font-label text-label-lg text-on-primary disabled:opacity-50">
                {saving ? 'Saving...' : editing ? 'Save changes' : 'Add review'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toDelete && (
        <Modal danger busy={deleting} title="Delete review?" confirmLabel="Delete review" onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          <p>
            Permanently delete the review by &ldquo;{toDelete.name}&rdquo;? Their saved email is deleted too. Want to keep it but not show it? Use <strong>Hide</strong> instead.
          </p>
        </Modal>
      )}
    </section>
  );
};

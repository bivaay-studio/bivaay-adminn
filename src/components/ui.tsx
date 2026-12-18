import React, { useState } from 'react';
import { uploadImage } from '../lib/imageUtils';
import { Icon } from './Icon';

export function friendly(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err);
  if (/offline|unavailable|network|failed to fetch/i.test(m)) return 'No internet connection. Nothing was saved. Check your network and try again.';
  if (/permission/i.test(m)) return 'This account is not allowed to make changes. Sign in with an admin account.';
  if (/quota|resource-exhausted/i.test(m)) return 'Database daily limit reached. Please try again later.';
  if (/longer than|exceeds|too large/i.test(m)) return 'The photos are too large. Please use smaller photos.';
  return m.startsWith('{') ? 'Something went wrong and nothing was saved. Please try again.' : m;
}

export const Notice = ({ children }: { children: React.ReactNode }) => (
  <p role="alert" className="flex items-start gap-2 rounded-md border-2 border-red-600 bg-red-50 px-4 py-3 font-body text-body-md font-semibold text-red-700">
    <Icon name="error" className="text-title-lg" />
    <span>{children}</span>
  </p>
);

export const Loader = ({ label = 'Loading...', overlay = false }) => (
  <div role="status" className={`flex flex-col items-center justify-center gap-3 ${overlay ? 'fixed inset-0 z-[70] bg-white/80' : 'py-16'}`}>
    <div className="relative h-20 w-20">
      <div className="absolute inset-0 animate-spin rounded-full border-4 border-outline border-t-primary" />
      <img src="/images/logo.jpg" alt="Bivaay Studio" className="absolute inset-2 h-16 w-16 animate-pulse rounded-full object-cover" />
    </div>
    <span className="font-label text-label-lg text-primary">{label}</span>
  </div>
);

export const ProductName = ({ name }: { name: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <span title={name} onClick={() => setOpen(!open)} className={`font-title text-title-md text-on-surface break-words cursor-pointer ${open ? '' : 'line-clamp-2'}`}>
      {name}
    </span>
  );
};

interface ModalProps {
  title: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  children: React.ReactNode;
  /** Optional extra button between Cancel and the main one (e.g. a "No" choice). */
  secondaryLabel?: string;
  onSecondary?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const Modal = ({ title, confirmLabel, danger, busy, children, secondaryLabel, onSecondary, onConfirm, onCancel }: ModalProps) => (
  <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6">
    <div className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-outline bg-surface p-6">
      <h2 className="font-headline text-title-lg">{title}</h2>
      <div className="flex flex-col gap-3 break-words font-body text-body-md">{children}</div>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={busy} onClick={onCancel} className="cursor-pointer rounded-full border border-outline px-5 py-2 font-label text-label-lg">Cancel</button>
        {secondaryLabel && onSecondary && (
          <button type="button" disabled={busy} onClick={onSecondary} className="cursor-pointer rounded-full border border-primary px-5 py-2 font-label text-label-lg text-primary disabled:opacity-50">{secondaryLabel}</button>
        )}
        <button type="button" disabled={busy} onClick={onConfirm} className={`cursor-pointer rounded-full px-5 py-2 font-label text-label-lg text-white disabled:opacity-50 ${danger ? 'bg-red-600' : 'bg-primary'}`}>
          {busy ? 'Please wait...' : confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

export const CategoryCreator = ({ onCreate, onDone }: { onCreate: (name: string, image: string) => Promise<{ name: string }>; onDone: (name: string) => void }) => {
  const [name, setName] = useState('');
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!name.trim()) return setError('Enter a category name.');
    if (!image) return setError('Add a category image.');
    setBusy(true);
    setError('');
    try {
      const created = await onCreate(name, image);
      setName('');
      setImage('');
      onDone(created.name);
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-md border border-outline bg-surface-container-low p-3">
      <div className="flex items-center gap-3">
        <label className="flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-outline-strong text-label-sm">
          {image ? <img src={image} alt="Category preview" className="h-full w-full object-cover" /> : 'Image *'}
          <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              setImage(await uploadImage(file));
              setError('');
            } catch (err) {
              setError(friendly(err));
            }
          }} />
        </label>
        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void create(); } }} placeholder="New category name" aria-label="New category name" className="min-w-0 flex-1 rounded-md border border-outline px-3 py-2" />
        <button type="button" disabled={busy} onClick={create} className="shrink-0 cursor-pointer rounded-full bg-primary px-4 py-2 font-label text-label-sm text-on-primary disabled:opacity-50">{busy ? 'Adding...' : 'Add'}</button>
      </div>
      {error && <Notice>{error}</Notice>}
    </div>
  );
};
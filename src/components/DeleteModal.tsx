import React from 'react';
import { Product } from '../types';
import { Icon } from './Icon';

interface DeleteModalProps {
  product: Product | null;
  deleting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteModal: React.FC<DeleteModalProps> = ({
  product,
  deleting = false,
  onCancel,
  onConfirm,
}) => {
  if (!product) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      className="fixed inset-0 z-50 bg-charcoal/40 flex items-center justify-center p-6"
    >
      <div className="bg-surface border border-outline rounded-lg max-w-md w-full p-8 flex flex-col gap-4">
        <div className="flex items-center gap-2.5 text-secondary">
          <Icon name="delete_forever" className="text-headline-md" />
          <h2 id="delete-modal-title" className="font-headline text-headline-md text-on-surface">
            Delete Product?
          </h2>
        </div>
        <p className="font-body text-body-md text-on-surface-muted break-words">
          Are you sure you want to permanently delete &ldquo;{product.name}&rdquo;? Ye wapas nahi aayega.
        </p>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="px-5 py-2 rounded-full border border-outline text-on-surface font-label text-label-lg hover:border-primary whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label text-label-lg hover:bg-on-secondary-container whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {deleting ? 'Deleting...' : 'Delete Product'}
          </button>
        </div>
      </div>
    </div>
  );
};

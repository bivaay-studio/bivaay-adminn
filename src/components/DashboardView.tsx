import React from 'react';
import { Category, Product } from '../types';
import { ProductTable } from './ProductTable';
import { Icon } from './Icon';

interface DashboardViewProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  isCloudMode: boolean;
  isSeededInCloud: boolean | null;
  seedingCloud: boolean;
  onSeedStarter: () => void;
  onAddNew: () => void;
  onViewAllProducts: () => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleAvailability: (product: Product) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  products,
  categories,
  loading,
  isCloudMode,
  isSeededInCloud,
  seedingCloud,
  onSeedStarter,
  onAddNew,
  onViewAllProducts,
  onEdit,
  onDelete,
  onToggleAvailability,
}) => {
  const recentProducts = [...products].slice(-4).reverse();
  const showSeedBanner =
    isCloudMode && !loading && products.length === 0 && isSeededInCloud === false;

  return (
    <section className="flex flex-col gap-8">
      {showSeedBanner && (
        <div className="border border-antique-gold bg-warm-beige/50 rounded-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-title-lg text-primary">
              Your Firestore workspace is ready
            </h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              Load the 6 starter Bivaay Studio handmade products and 7 categories into your cloud database, or add your own from scratch.
            </p>
          </div>
          <button
            type="button"
            disabled={seedingCloud}
            onClick={onSeedStarter}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-on-primary font-label text-label-lg hover:bg-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Icon name="cloud_upload" className="text-title-md" />
            <span>{seedingCloud ? 'Loading Catalog...' : 'Load Starter Catalog'}</span>
          </button>
        </div>
      )}

      {/* KPI Cards + Quick Action */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-stretch">
        <div className="border border-outline rounded-md p-6 bg-surface flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-on-surface-muted">Total Products</span>
            <Icon name="inventory_2" className="text-title-lg text-primary" />
          </div>
          <p className="font-headline text-display-lg text-primary tabular-nums">
            {loading ? '—' : products.length}
          </p>
        </div>

        <div className="border border-outline rounded-md p-6 bg-surface flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-on-surface-muted">Total Categories</span>
            <Icon name="category" className="text-title-lg text-secondary" />
          </div>
          <p className="font-headline text-display-lg text-secondary tabular-nums">
            {loading ? '—' : categories.length}
          </p>
        </div>

        <div className="rounded-md p-6 bg-warm-beige text-on-warm-beige border border-antique-gold flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase tracking-wider">Quick Action</span>
            <p className="font-headline text-title-md text-primary">
              Naya handmade product add karein
            </p>
          </div>
          <button
            type="button"
            onClick={onAddNew}
            className="self-start inline-flex items-center gap-1.5 px-6 py-2 rounded-full bg-primary text-on-primary font-label text-label-lg hover:bg-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Icon name="add" className="text-title-md" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* Recently Added Products */}
      <div className="border border-outline rounded-md bg-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-outline flex items-center justify-between gap-4">
          <h2 className="font-headline text-title-lg text-primary">Recently Added Products</h2>
          <button
            type="button"
            onClick={onViewAllProducts}
            className="font-label text-label-lg text-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All Products →
          </button>
        </div>
        <ProductTable
          products={recentProducts}
          loading={loading}
          emptyMessage="Abhi koi product add nahi hua hai."
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleAvailability={onToggleAvailability}
        />
      </div>
    </section>
  );
};

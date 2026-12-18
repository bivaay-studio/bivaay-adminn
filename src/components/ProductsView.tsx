import React, { useMemo, useState } from 'react';
import { Category, Product } from '../types';
import { ProductTable } from './ProductTable';
import { Icon } from './Icon';

interface ProductsViewProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleAvailability: (product: Product) => void;
}

const PAGE_SIZE = 10;
const byName = (a: Product, b: Product) => a.name.localeCompare(b.name);
const SORTS: Record<string, { label: string; compare: (a: Product, b: Product) => number }> = {
  newest: { label: 'Newest first', compare: (a, b) => b.createdAtMs - a.createdAtMs },
  oldest: { label: 'Oldest first', compare: (a, b) => a.createdAtMs - b.createdAtMs },
  updated: { label: 'Recently edited', compare: (a, b) => b.updatedAtMs - a.updatedAtMs },
  az: { label: 'Name A to Z', compare: byName },
  za: { label: 'Name Z to A', compare: (a, b) => byName(b, a) },
  low: { label: 'Price low to high', compare: (a, b) => a.price - b.price },
  high: { label: 'Price high to low', compare: (a, b) => b.price - a.price },
  category: { label: 'Category A to Z', compare: (a, b) => a.category.localeCompare(b.category) || byName(a, b) },
  out: { label: 'Out of stock first', compare: (a, b) => Number(a.available) - Number(b.available) },
  in: { label: 'In stock first', compare: (a, b) => Number(b.available) - Number(a.available) },
};

export const ProductsView: React.FC<ProductsViewProps> = ({
  products,
  categories,
  loading,
  onEdit,
  onDelete,
  onToggleAvailability,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
      return matchQ && matchCat;
    });
  }, [products, searchQuery, selectedCategory]);

  const sorted = [...filteredProducts].sort(SORTS[sort].compare);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  return (
    <section className="flex flex-col gap-6">
      {/* Search & Category Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Icon name="search" className="text-on-surface-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            placeholder="Search product name..."
            aria-label="Search product name"
            className="w-full pl-11 pr-4 py-2 rounded-full bg-surface border border-outline font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select aria-label="Sort products" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="rounded-full bg-surface border border-outline px-4 py-2 font-body text-body-sm">
            {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
          </select>
          <label htmlFor="admin-cat-filter" className="font-label text-label-lg text-on-surface whitespace-nowrap">
            Category:
          </label>
          <select
            id="admin-cat-filter"
            value={selectedCategory}
            onChange={(e) => { setSelectedCategory(e.target.value); setPage(1); }}
            className="rounded-full bg-surface border border-outline px-4 py-2 font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Product Listing Table */}
      <div className="border border-outline rounded-md bg-surface overflow-hidden">
        <ProductTable
          products={sorted.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)}
          priceHeader="Price (₹)"
          statusHeader="Availability"
          loading={loading}
          emptyMessage="Koi product nahi mila."
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleAvailability={onToggleAvailability}
        />
      </div>

      {!loading && sorted.length > 0 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-2">
          <span className="w-full text-center font-body text-body-sm text-on-surface-muted">
            {(current - 1) * PAGE_SIZE + 1}-{Math.min(current * PAGE_SIZE, sorted.length)} of {sorted.length} products
          </span>
          <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className="rounded-full border border-outline px-4 py-2 cursor-pointer disabled:opacity-40">Prev</button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" aria-current={n === current ? 'page' : undefined} onClick={() => setPage(n)} className={`h-10 w-10 rounded-full border cursor-pointer ${n === current ? 'bg-primary text-on-primary border-primary' : 'border-outline'}`}>{n}</button>
          ))}
          <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className="rounded-full border border-outline px-4 py-2 cursor-pointer disabled:opacity-40">Next</button>
        </nav>
      )}
    </section>
  );
};

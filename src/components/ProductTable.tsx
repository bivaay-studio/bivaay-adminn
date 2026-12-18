import React from 'react';
import { Product } from '../types';
import { SafeImage } from './SafeImage';
import { ProductName } from './ui';
import { Icon } from './Icon';

interface ProductTableProps {
  products: Product[];
  priceHeader?: string;
  statusHeader?: string;
  emptyMessage?: string;
  loading?: boolean;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleAvailability: (product: Product) => void;
}

export const ProductTable: React.FC<ProductTableProps> = ({
  products,
  priceHeader = 'Price',
  statusHeader = 'Status',
  emptyMessage = 'Koi product nahi mila.',
  loading = false,
  onEdit,
  onDelete,
  onToggleAvailability,
}) => {
  return (
    <>
    <ul className="md:hidden divide-y divide-outline">
      {!loading && products.length === 0 && <li className="p-8 text-center text-on-surface-muted">{emptyMessage}</li>}
      {!loading && products.map((product) => (
        <li key={product.id} className="flex flex-col gap-3 p-4">
          <div className="flex gap-3">
            <SafeImage src={product.images[0]} alt={product.name} className="h-20 w-20 shrink-0 rounded-sm object-cover" />
            <div className="min-w-0">
              <ProductName name={product.name} />
              <p className="font-body text-body-sm text-on-surface-muted">{product.category}</p>
              <p className="font-title text-title-md text-primary">₹{product.price}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 font-label text-label-sm">
            <button type="button" onClick={() => onToggleAvailability(product)} className={`rounded-full py-2.5 ${product.available ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-red-600 text-white'}`}>{product.available ? 'In Stock' : 'Out of Stock'}</button>
            <button type="button" onClick={() => onEdit(product)} className="rounded-full border border-outline py-2.5">Edit</button>
            <button type="button" onClick={() => onDelete(product)} className="rounded-full border border-red-600 py-2.5 text-red-600">Delete</button>
          </div>
        </li>
      ))}
    </ul>
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-outline bg-surface-container-low">
            <th className="py-3 px-6 font-label text-label-sm text-on-surface-muted uppercase whitespace-nowrap">
              Product
            </th>
            <th className="py-3 px-4 font-label text-label-sm text-on-surface-muted uppercase whitespace-nowrap">
              Category
            </th>
            <th className="py-3 px-4 font-label text-label-sm text-on-surface-muted uppercase whitespace-nowrap">
              {priceHeader}
            </th>
            <th className="py-3 px-4 font-label text-label-sm text-on-surface-muted uppercase whitespace-nowrap">
              {statusHeader}
            </th>
            <th className="py-3 px-6 font-label text-label-sm text-on-surface-muted uppercase text-right whitespace-nowrap">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline">
          {loading ? (
            [0, 1, 2, 3].map((row) => (
              <tr key={row} className="animate-pulse">
                <td className="py-3 px-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-sm bg-surface-container shrink-0" />
                    <div className="h-4 w-36 rounded bg-surface-container" />
                  </div>
                </td>
                <td className="py-3 px-4">
                  <div className="h-3.5 w-24 rounded bg-surface-container" />
                </td>
                <td className="py-3 px-4">
                  <div className="h-4 w-14 rounded bg-surface-container" />
                </td>
                <td className="py-3 px-4">
                  <div className="h-6 w-20 rounded-full bg-surface-container" />
                </td>
                <td className="py-3 px-6 text-right">
                  <div className="inline-flex gap-2">
                    <div className="h-7 w-16 rounded-full bg-surface-container" />
                    <div className="h-7 w-20 rounded-full bg-surface-container" />
                  </div>
                </td>
              </tr>
            ))
          ) : products.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-10 text-center font-body text-body-md text-on-surface-muted">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            products.map((product) => (
              <tr key={product.id} className="hover:bg-surface-container-low transition-colors">
                <td className="py-3 px-6">
                  <div className="flex items-center gap-4 max-w-xs">
                    <SafeImage
                      src={product.images[0]}
                      alt={product.name}
                      className="w-12 h-12 rounded-sm object-cover border border-outline shrink-0"
                    />
                    <ProductName name={product.name} />
                  </div>
                </td>
                <td className="py-3 px-4 font-body text-body-sm text-on-surface-muted whitespace-nowrap">
                  {product.category}
                </td>
                <td className="py-3 px-4 font-title text-title-md text-primary tabular-nums whitespace-nowrap">
                  ₹{product.price}
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onToggleAvailability(product)}
                    title="Click to toggle stock availability"
                    className={`inline-flex items-center px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      product.available
                        ? 'bg-tertiary-container text-on-tertiary-container hover:bg-tertiary-container/80'
                        : 'bg-red-600 text-white hover:bg-red-700'
                    }`}
                  >
                    {product.available ? 'In Stock' : 'Out of Stock'}
                  </button>
                </td>
                <td className="py-3 px-6 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEdit(product)}
                      aria-label={`Edit ${product.name}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-outline text-on-surface hover:border-primary hover:text-primary font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <Icon name="edit" className="text-title-md" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(product)}
                      aria-label={`Delete ${product.name}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-outline text-secondary hover:bg-secondary hover:text-on-secondary hover:border-secondary font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                    >
                      <Icon name="delete" className="text-title-md" />
                      <span>Delete</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
    </>
  );
};

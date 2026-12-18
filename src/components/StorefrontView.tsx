import React, { useMemo, useState } from 'react';
import { STUDIO_LOGO_URL } from '../data/seedCatalog';
import { Category, Product } from '../types';
import { SafeImage } from './SafeImage';
import { Icon } from './Icon';

interface StorefrontViewProps {
  products: Product[];
  categories: Category[];
  onBackToAdmin: () => void;
}

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  products,
  categories,
  onBackToAdmin,
}) => {
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const visibleProducts = useMemo(() => {
    if (activeCategory === 'all') return products;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  return (
    <section className="flex flex-col gap-8">
      {/* Storefront Banner */}
      <div className="rounded-lg border border-antique-gold bg-warm-beige/60 p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <SafeImage
            src={STUDIO_LOGO_URL}
            alt="Bivaay Studio"
            className="w-16 h-16 rounded-full object-cover border border-antique-gold shrink-0"
          />
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-primary">
              Bivaay Studio — Storefront Preview
            </h2>
            <p className="font-accent text-body-md text-secondary">
              Haath se bana. Dil se manage kiya.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToAdmin}
          className="self-start md:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-on-primary font-label text-label-lg hover:bg-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Icon name="arrow_back" className="text-title-md" />
          <span>Back to Admin Portal</span>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`px-4 py-2 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeCategory === 'all'
              ? 'bg-primary text-on-primary'
              : 'border border-outline bg-surface text-on-surface hover:border-primary'
          }`}
        >
          All Creations ({products.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.name)}
            className={`px-4 py-2 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeCategory === cat.name
                ? 'bg-primary text-on-primary'
                : 'border border-outline bg-surface text-on-surface hover:border-primary'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Product Grid */}
      {visibleProducts.length === 0 ? (
        <div className="border border-outline rounded-md p-12 text-center bg-surface">
          <p className="font-body text-body-md text-on-surface-muted">
            Is category mein abhi koi product available nahi hai.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleProducts.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => {
                setSelectedProduct(product);
                setActiveImageIdx(0);
              }}
              className="text-left border border-outline rounded-md overflow-hidden bg-surface hover:border-primary transition-colors flex flex-col cursor-pointer group"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-surface-container-low border-b border-outline">
                <SafeImage
                  src={product.images[0]}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-5 flex flex-col gap-2 flex-1 justify-between">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 font-body text-body-sm text-on-surface-muted">
                    <span>{product.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className={product.available ? 'text-on-tertiary-container' : 'text-secondary'}>
                      {product.available ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </div>
                  <h3 className="font-headline text-title-lg text-on-surface">{product.name}</h3>
                </div>
                <div className="pt-2 flex items-center justify-between border-t border-outline">
                  <span className="font-title text-title-lg text-primary tabular-nums">
                    ₹{product.price}
                  </span>
                  <span className="font-label text-label-sm text-primary group-hover:underline">
                    View Details →
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Modal for Multi-Image Product Inspection */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="storefront-modal-title"
          className="fixed inset-0 z-50 bg-charcoal/50 flex items-center justify-center p-6"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-surface border border-outline rounded-lg max-w-xl w-full overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/3] bg-surface-container-low border-b border-outline relative">
              <SafeImage
                src={selectedProduct.images[activeImageIdx] || selectedProduct.images[0]}
                alt={selectedProduct.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                aria-label="Close product preview"
                onClick={() => setSelectedProduct(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-surface/90 border border-outline flex items-center justify-center text-on-surface hover:border-primary cursor-pointer"
              >
                <Icon name="close" className="text-title-md" />
              </button>
            </div>

            {selectedProduct.images.length > 1 && (
              <div className="px-6 pt-4 flex items-center gap-2.5">
                {selectedProduct.images.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`w-14 h-14 rounded-sm overflow-hidden border cursor-pointer ${
                      activeImageIdx === idx ? 'border-primary ring-2 ring-primary/30' : 'border-outline'
                    }`}
                  >
                    <SafeImage
                      src={imgUrl}
                      alt={`${selectedProduct.name} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="p-6 flex flex-col gap-2">
              <div className="flex items-center gap-2 font-body text-body-sm text-on-surface-muted">
                <span>{selectedProduct.category}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedProduct.available ? 'In Stock' : 'Currently Out of Stock'}</span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <h3 id="storefront-modal-title" className="font-headline text-headline-md text-primary">
                  {selectedProduct.name}
                </h3>
                <span className="font-title text-title-lg text-primary tabular-nums shrink-0">
                  ₹{selectedProduct.price}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AdminNavDrawer, NavItem } from './components/AdminNavDrawer';
import { CategoriesView } from './components/CategoriesView';
import { DashboardView } from './components/DashboardView';
import { DeleteModal } from './components/DeleteModal';
import { ProductFormView } from './components/ProductFormView';
import { ProductsView } from './components/ProductsView';
import { ReviewsView } from './components/ReviewsView';
import { SafeImage } from './components/SafeImage';
import { SettingsView } from './components/SettingsView';
import { StorefrontView } from './components/StorefrontView';
import { STUDIO_LOGO_URL } from './data/seedCatalog';
import { LoginView } from './components/LoginView';
import { Loader, Modal, Notice, friendly } from './components/ui';
import { useStudioCatalog } from './hooks/useStudioCatalog';
import { AdminView, Product, ProductDraft } from './types';
import { Icon } from './components/Icon';

const PAGE_HEADINGS: Record<AdminView, string> = {
  dashboard: 'Dashboard',
  products: 'Product Management',
  form: 'Add / Edit Product',
  categories: 'Categories',
  reviews: 'Reviews',
  storefront: 'Storefront Preview',
  settings: 'Settings',
};

export default function App() {
  const {
    authReady,
    user,
    access,
    isCloudMode,
    loadingCloud,
    isSeededInCloud,
    seedingCloud,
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
    authError,
    seedStarterCatalog,
    addCategory,
    deleteCategory,
    setCategoryImage,
    addProduct,
    updateProduct,
    toggleProductAvailability,
    deleteProduct,
  } = useStudioCatalog();

  const [activeView, setActiveView] = useState<AdminView>('dashboard');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ msg: string; error: boolean } | null>(null);
  const [pendingStock, setPendingStock] = useState<Product | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Customer reviews posted since the admin last opened the Reviews section get a badge.
  const [reviewsSeenMs, setReviewsSeenMs] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('bivaay_admin_reviews_seen') ?? 0) || 0;
    } catch {
      return 0;
    }
  });
  const newReviewCount = reviews.filter((r) => r.source === 'customer' && r.createdAtMs > reviewsSeenMs).length;
  // The "New" chips stay for the whole visit, then clear the next time the section is opened.
  const [seenBeforeMs, setSeenBeforeMs] = useState(reviewsSeenMs);

  const showToast = useCallback((msg: string, error = false) => {
    setToastMsg({ msg, error });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, error ? 6000 : 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const openAddForm = useCallback(() => {
    setEditingProduct(null);
    setActiveView('form');
    setMobileNavOpen(false);
  }, []);

  const openEditForm = useCallback((product: Product) => {
    setEditingProduct(product);
    setActiveView('form');
    setMobileNavOpen(false);
  }, []);

  const handleNavigate = useCallback(
    (view: AdminView) => {
      if (view === 'form') {
        openAddForm();
        return;
      }
      setEditingProduct(null);
      setActiveView(view);
      setMobileNavOpen(false);
      if (view === 'reviews') {
        const now = Date.now();
        setSeenBeforeMs(reviewsSeenMs);
        setReviewsSeenMs(now);
        try {
          localStorage.setItem('bivaay_admin_reviews_seen', String(now));
        } catch {
          /* private mode: the badge just comes back next time */
        }
      }
    },
    [openAddForm, reviewsSeenMs]
  );

  const handleSaveProduct = useCallback(
    async (draft: ProductDraft, editingId?: string) => {
      if (editingId) {
        await updateProduct(editingId, draft);
        showToast('Product updated!');
      } else {
        await addProduct(draft);
        showToast('New product added!');
      }
      setEditingProduct(null);
      setActiveView('products');
    },
    [addProduct, showToast, updateProduct]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteProduct(pendingDelete.id);
      setPendingDelete(null);
      showToast('Product permanently deleted.');
    } catch (err) {
      setPendingDelete(null);
      showToast(friendly(err), true);
    } finally {
      setDeleting(false);
    }
  }, [deleteProduct, pendingDelete, showToast]);

  const handleToggleAvailability = useCallback(
    async (product: Product) => {
      try {
        await toggleProductAvailability(product);
        showToast(product.available ? `${product.name.slice(0, 60)} is now Out of Stock` : `${product.name.slice(0, 60)} is back In Stock`, product.available);
      } catch (err) {
        showToast(friendly(err), true);
      }
      setPendingStock(null);
    },
    [showToast, toggleProductAvailability]
  );

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    showToast('Signed out.');
  }, [showToast, signOutUser]);

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'products', label: 'Products', icon: 'inventory_2' },
    { id: 'form', label: 'Add Product', icon: 'add_box' },
    { id: 'categories', label: 'Categories', icon: 'category' },
    { id: 'reviews', label: 'Reviews', icon: 'reviews', badge: activeView === 'reviews' ? 0 : newReviewCount },
    { id: 'settings', label: 'Settings', icon: 'settings' },
    { id: 'storefront', label: 'Storefront', icon: 'storefront' },
  ];
  const sidebarItems = navItems.filter((i) => i.id !== 'storefront');

  if (access === 'checking') return <Loader />;
  if (access !== 'admin') {
    return (
      <LoginView
        access={access}
        email={user?.email ?? null}
        onSignIn={signInWithPassword}
        onReset={sendPasswordReset}
        onSendVerification={sendVerification}
        onCheckVerified={refreshVerification}
        onSignOut={signOutUser}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-surface text-on-surface">
      {authError && <div className="fixed inset-x-0 top-0 z-50 p-2"><Notice>{friendly(new Error(authError))}</Notice></div>}
      {/* Sidebar Navigation (Desktop & Tablet) */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col justify-between border-r border-outline bg-surface min-h-screen p-6">
        <div className="flex flex-col gap-8">
          {/* Brand Header */}
          <div className="flex items-center gap-2.5 pb-4 border-b border-outline">
            <SafeImage
              src={STUDIO_LOGO_URL}
              alt="Bivaay Studio"
              className="w-11 h-11 rounded-full object-cover border border-outline shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md text-primary truncate">
                Bivaay Studio
              </span>
              <span className="font-label text-label-sm text-secondary">Admin Portal</span>
            </div>
          </div>

          {/* Nav Links */}
          <nav aria-label="Admin Navigation" className="flex flex-col gap-1">
            {sidebarItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-md font-label text-label-lg text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <Icon name={item.icon} className="text-title-md" />
                  <span className="flex-1">{item.label}</span>
                  {item.badge ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 font-label text-label-sm text-on-secondary tabular-nums">{item.badge}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Studio Link & Account Footer */}
        <div className="pt-4 border-t border-outline flex flex-col gap-2.5">
          {authReady && (
            user ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-surface-container-low border border-outline">
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm text-primary truncate">
                    {user.displayName || 'Studio Admin'}
                  </span>
                  <span className="font-body text-[12px] text-on-surface-muted truncate">
                    {user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="font-label text-label-sm text-secondary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            ) : null
          )}

          <button
            type="button"
            onClick={() => handleNavigate(activeView === 'storefront' ? 'dashboard' : 'storefront')}
            className={`flex items-center justify-between px-4 py-2 rounded-md border font-label text-label-sm transition-colors cursor-pointer ${
              activeView === 'storefront'
                ? 'border-primary bg-primary-container text-primary'
                : 'border-outline text-on-surface hover:border-primary hover:text-primary'
            }`}
          >
            <span>{activeView === 'storefront' ? 'Back to Admin' : 'View Storefront'}</span>
            <Icon name="open_in_new" className="text-title-md" />
          </button>

          <p className="font-accent text-body-sm text-on-surface-muted px-1">
            Haath se bana. Dil se manage kiya.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 border-b border-outline bg-surface px-3 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
              className="relative md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-outline text-on-surface hover:border-primary hover:text-primary shrink-0 cursor-pointer"
            >
              <Icon name="menu" className="text-title-lg" />
              {newReviewCount > 0 && activeView !== 'reviews' && (
                <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-secondary ring-2 ring-surface" aria-hidden="true" />
              )}
            </button>
            <h1 className="font-headline text-title-lg text-primary truncate">
              {PAGE_HEADINGS[activeView]}
            </h1>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            aria-label="Add New Product"
            className="inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:px-4 rounded-full bg-primary text-on-primary font-label text-label-lg hover:bg-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Icon name="add" className="text-title-md" />
            <span className="hidden sm:inline">Add New Product</span>
          </button>
        </header>

        {/* Mobile slide-out menu */}
        {mobileNavOpen && (
          <AdminNavDrawer
            items={navItems}
            active={activeView}
            email={user?.email ?? null}
            displayName={user?.displayName ?? null}
            onSelect={handleNavigate}
            onSignOut={() => {
              setMobileNavOpen(false);
              void handleSignOut();
            }}
            onClose={() => setMobileNavOpen(false)}
          />
        )}

        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-8">
          {loadingCloud && <Loader label="Loading your studio..." />}

          {activeView === 'dashboard' && (
            <DashboardView
              products={products}
              categories={categories}
              loading={loadingCloud}
              isCloudMode={isCloudMode}
              isSeededInCloud={isSeededInCloud}
              seedingCloud={seedingCloud}
              onSeedStarter={async () => {
                await seedStarterCatalog();
                showToast('Starter catalog loaded into Firestore!');
              }}
              onAddNew={openAddForm}
              onViewAllProducts={() => handleNavigate('products')}
              onEdit={openEditForm}
              onDelete={(p) => setPendingDelete(p)}
              onToggleAvailability={setPendingStock}
            />
          )}

          {activeView === 'products' && (
            <ProductsView
              products={products}
              categories={categories}
              loading={loadingCloud}
              onEdit={openEditForm}
              onDelete={(p) => setPendingDelete(p)}
              onToggleAvailability={setPendingStock}
            />
          )}

          {activeView === 'form' && (
            <ProductFormView
              editingProduct={editingProduct}
              categories={categories}
              onCreateCategory={addCategory}
              onSaveProduct={handleSaveProduct}
              onCancel={() => handleNavigate('products')}
              onNotify={showToast}
            />
          )}

          {activeView === 'categories' && (
            <CategoriesView
              categories={categories}
              products={products}
              onCreateCategory={addCategory}
              onSetImage={setCategoryImage}
              onDeleteCategory={deleteCategory}
              onNotify={showToast}
            />
          )}

          {activeView === 'reviews' && (
            <ReviewsView
              reviews={reviews}
              products={products}
              seenBeforeMs={seenBeforeMs}
              onAdd={addReview}
              onUpdate={updateReview}
              onSetVisible={setReviewVisible}
              onDelete={deleteReview}
              onNotify={showToast}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView settings={settings} loading={!settingsLoaded} onSave={saveSettings} onNotify={showToast} />
          )}

          {activeView === 'storefront' && (
            <StorefrontView
              products={products}
              categories={categories}
              onBackToAdmin={() => handleNavigate('dashboard')}
            />
          )}
        </main>
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteModal
        product={pendingDelete}
        deleting={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      {pendingStock && (
        <Modal
          danger={pendingStock.available}
          title={pendingStock.available ? 'Mark as Out of Stock?' : 'Mark as In Stock?'}
          confirmLabel="Yes, confirm"
          onConfirm={() => handleToggleAvailability(pendingStock)}
          onCancel={() => setPendingStock(null)}
        >
          <p>&ldquo;{pendingStock.name}&rdquo; will {pendingStock.available ? 'show as Out of Stock and be hidden from the shop.' : 'be visible in the shop again.'}</p>
        </Modal>
      )}

      {/* Status Toast */}
      {toastMsg && (
        <div
          role="status"
          className={`fixed bottom-6 left-4 right-4 sm:left-auto sm:max-w-md z-[60] px-6 py-3 rounded-md text-white font-label text-label-lg shadow-lg break-words ${toastMsg.error ? 'bg-red-600' : 'bg-primary'}`}
        >
          {toastMsg.msg}
        </div>
      )}
    </div>
  );
}

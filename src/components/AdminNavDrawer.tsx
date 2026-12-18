import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { STUDIO_LOGO_URL } from '../data/seedCatalog';
import { AdminView } from '../types';
import { SafeImage } from './SafeImage';
import { Icon } from './Icon';

export interface NavItem {
  id: AdminView;
  label: string;
  icon: string;
  /** Small count bubble, e.g. new reviews. */
  badge?: number;
}

interface Props {
  items: NavItem[];
  active: AdminView;
  email: string | null;
  displayName: string | null;
  onSelect: (view: AdminView) => void;
  onSignOut: () => void;
  onClose: () => void;
}

/** Slide-out menu for phones and tablets. Same pattern as the shop's menu: one tap to any admin section. */
export function AdminNavDrawer({ items, active, email, displayName, onSelect, onSignOut, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const desktop = window.matchMedia('(min-width: 768px)');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    const onResize = () => desktop.matches && close.current();
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    window.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onResize);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onResize);
      opener?.focus({ preventScroll: true });
    };
  }, []);

  const mainItems = items.filter((i) => i.id !== 'storefront');
  const storefront = items.find((i) => i.id === 'storefront');

  return createPortal(
    <div className="md:hidden">
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-50 bg-charcoal/40 animate-fade-in" />
      <aside role="dialog" aria-modal="true" aria-label="Admin navigation" className="fixed inset-y-0 left-0 z-50 flex w-80 max-w-[85vw] flex-col justify-between gap-4 overflow-y-auto border-r border-outline bg-surface animate-drawer-in">
        <div className="flex flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-outline px-4">
            <div className="flex min-w-0 items-center gap-2">
              <SafeImage src={STUDIO_LOGO_URL} alt="" className="h-10 w-10 shrink-0 rounded-full border border-outline object-cover" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-headline text-title-md text-primary">Bivaay Studio</span>
                <span className="font-label text-label-sm text-secondary">Admin Portal</span>
              </span>
            </div>
            <button ref={closeRef} type="button" aria-label="Close menu" onClick={onClose} className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-outline text-on-surface hover:bg-surface-container">
              <Icon name="close" className="text-title-md" />
            </button>
          </div>

          <nav aria-label="Admin sections" className="flex flex-col gap-1 p-4">
            {mainItems.map((item) => {
              const on = active === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onSelect(item.id)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-full px-4 py-2.5 ${on ? 'bg-primary text-on-primary' : 'text-on-surface hover:bg-surface-container'}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon name={item.icon} className={`text-title-md ${on ? '' : 'text-primary'}`} />
                    <span className="font-label text-label-lg">{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 font-label text-label-sm text-on-secondary tabular-nums">{item.badge}</span>
                  ) : (
                    <Icon name="chevron_right" className={`text-title-md ${on ? '' : 'text-on-surface-muted'}`} />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-outline p-4">
          {storefront && (
            <button
              type="button"
              onClick={() => onSelect('storefront')}
              className={`flex cursor-pointer items-center justify-between rounded-full border px-4 py-2.5 font-label text-label-lg ${active === 'storefront' ? 'border-primary bg-primary-container text-primary' : 'border-outline text-on-surface'}`}
            >
              <span className="flex items-center gap-2.5">
                <Icon name="storefront" className="text-title-md text-primary" />
                {storefront.label}
              </span>
              <Icon name="open_in_new" className="text-title-md" />
            </button>
          )}
          {email && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-outline bg-surface-container-low px-3 py-2">
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-label text-label-sm text-primary">{displayName || 'Studio Admin'}</span>
                <span className="truncate font-body text-body-sm text-on-surface-muted">{email}</span>
              </div>
              <button type="button" onClick={onSignOut} className="shrink-0 cursor-pointer whitespace-nowrap font-label text-label-lg text-secondary hover:underline">
                Sign out
              </button>
            </div>
          )}
          <p className="text-center font-label text-label-sm text-on-surface-muted">Haath se bana • Dil se manage kiya</p>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

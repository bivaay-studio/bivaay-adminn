import { FormEvent, useEffect, useState } from 'react';
import { formatWhatsApp, normalizeWhatsApp, whatsAppLink } from '../lib/whatsapp';
import { StoreSettings } from '../types';
import { Loader, Notice, friendly } from './ui';

interface SettingsViewProps {
  settings: StoreSettings;
  loading: boolean;
  onSave: (draft: StoreSettings) => Promise<void>;
  onNotify: (msg: string, error?: boolean) => void;
}

/** The only place the studio's WhatsApp number and contact email are set. The shop reads them live. */
export function SettingsView({ settings, loading, onSave, onNotify }: SettingsViewProps) {
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Follow the saved values (first load, or a change made on another device).
  useEffect(() => {
    setWhatsapp(settings.whatsapp ? formatWhatsApp(settings.whatsapp) : '');
    setEmail(settings.email);
  }, [settings.whatsapp, settings.email]);

  let normalized = '';
  let numberError = '';
  try {
    normalized = normalizeWhatsApp(whatsapp);
  } catch (err) {
    numberError = (err as Error).message;
  }

  const unchanged = !numberError && normalized === settings.whatsapp && email.trim() === settings.email;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (numberError) return setError(numberError);
    setSaving(true);
    setError('');
    try {
      await onSave({ whatsapp: normalized, email: email.trim() });
      onNotify('Settings saved. The shop is updated.');
    } catch (err) {
      setError(friendly(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading settings..." />;

  const input = 'w-full rounded-md border border-outline px-3 py-2 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary';

  return (
    <form onSubmit={save} className="flex max-w-xl flex-col gap-6">
      {saving && <Loader overlay label="Saving settings..." />}

      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-title-lg text-primary">Contact details</h2>
        <p className="font-body text-body-md text-on-surface-muted">
          Used all over the shop: custom orders, the WhatsApp button, the footer and the Contact page. Nothing is hard-coded in the shop.
        </p>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="font-label text-label-lg">WhatsApp number</span>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          placeholder="e.g. 91 98765 43210"
          aria-invalid={Boolean(numberError)}
          className={`${input} num`}
        />
        {numberError ? (
          <span className="font-body text-body-sm text-red-700">{numberError}</span>
        ) : normalized ? (
          <span className="font-body text-body-sm text-on-surface-muted">
            Customers will chat with <strong className="num">{formatWhatsApp(normalized)}</strong>.{' '}
            <a href={whatsAppLink(normalized)} target="_blank" rel="noopener noreferrer" className="text-primary underline">
              Test it
            </a>
          </span>
        ) : (
          <span className="font-body text-body-sm text-on-surface-muted">
            Not set yet. Until you add it, the shop hides its WhatsApp buttons and custom orders cannot be sent.
          </span>
        )}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-label text-label-lg">Contact email (optional)</span>
        <input type="email" value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} placeholder="hello@yourstudio.com" className={input} />
        <span className="font-body text-body-sm text-on-surface-muted">Shown to customers in the shop footer and on the Contact page as a clickable email link, so they can write to you. The shop never sends emails from it. Leave empty to hide it.</span>
      </label>

      {error && <Notice>{error}</Notice>}

      <div className="flex items-center gap-4 border-t border-outline pt-4">
        <button
          type="submit"
          disabled={saving || unchanged || Boolean(numberError)}
          className="cursor-pointer rounded-full bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-on-primary-container disabled:cursor-default disabled:opacity-50"
        >
          Save settings
        </button>
        {unchanged && <span className="font-body text-body-sm text-on-surface-muted">Nothing to save yet.</span>}
      </div>
    </form>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { authMessage, checkEmail, checkPassword } from '../lib/authAccess';
import { Loader, Notice } from './ui';

interface LoginViewProps {
  /** signedOut = show the form. denied = signed in but not on the admin list. needsVerification = on the list, email not confirmed yet. */
  access: 'signedOut' | 'denied' | 'needsVerification';
  email: string | null;
  onSignIn: (email: string, password: string) => Promise<void>;
  onReset: (email: string) => Promise<void>;
  onSendVerification: () => Promise<void>;
  /** Re-reads the account. Resolves true once the email is confirmed. */
  onCheckVerified: () => Promise<boolean>;
  onSignOut: () => Promise<void>;
}

const MAX_TRIES = 5;
const LOCK_SECONDS = 30;
const RESEND_SECONDS = 60;

const input =
  'w-full rounded-md border border-outline bg-surface px-3 py-2.5 font-body text-body-md text-on-surface outline-none focus:border-primary disabled:opacity-60';
const primaryButton =
  'w-full cursor-pointer rounded-full bg-primary px-5 py-2.5 font-label text-label-lg text-on-primary transition-colors hover:bg-on-primary-container disabled:cursor-not-allowed disabled:opacity-50';
const linkButton = 'cursor-pointer font-label text-label-lg text-primary underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50';

/** Seconds left until `until` (a Date.now() value); ticks once a second while counting. */
function useCountdown(until: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

const Card = ({ children }: { children: React.ReactNode }) => (
  <main className="flex min-h-screen items-center justify-center bg-surface p-6 text-on-surface">
    <div className="flex w-full max-w-sm flex-col gap-5 rounded-lg border border-outline bg-surface p-7">
      <div className="flex flex-col items-center gap-3 text-center">
        <img src="/images/logo.jpg" alt="Bivaay Studio" className="h-16 w-16 rounded-full border border-outline object-cover" />
        <h1 className="font-headline text-title-lg">Bivaay Studio admin</h1>
      </div>
      {children}
    </div>
  </main>
);

const Success = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="rounded-md border border-green-600 bg-green-50 px-4 py-3 font-body text-body-md text-green-800">
    {children}
  </p>
);

export function LoginView({ access, email: signedInEmail, onSignIn, onReset, onSendVerification, onCheckVerified, onSignOut }: LoginViewProps) {
  const [mode, setMode] = useState<'signin' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [resetUntil, setResetUntil] = useState(0);
  const [verifyUntil, setVerifyUntil] = useState(0);
  const lockLeft = useCountdown(lockedUntil);
  const resetLeft = useCountdown(resetUntil);
  const verifyLeft = useCountdown(verifyUntil);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  useEffect(() => {
    setError('');
    setInfo('');
  }, [access]);

  // Coming back from the verification email: check again without making the person press anything.
  useEffect(() => {
    if (access !== 'needsVerification') return;
    const check = () => void onCheckVerified().catch(() => {});
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, [access, onCheckVerified]);

  const switchMode = (next: 'signin' | 'reset') => {
    setMode(next);
    setError('');
    setInfo('');
    setFieldErrors({});
  };

  const submitSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || lockLeft > 0) return;
    const errors = { email: checkEmail(email), password: checkPassword(password) };
    setFieldErrors({ email: errors.email || undefined, password: errors.password || undefined });
    setError('');
    if (errors.email || errors.password) return;
    void run(async () => {
      try {
        await onSignIn(email.trim(), password);
      } catch (err) {
        if (!alive.current) return;
        setError(authMessage(err));
        setPassword('');
        const next = fails + 1;
        setFails(next);
        if (next >= MAX_TRIES) {
          setFails(0);
          setLockedUntil(Date.now() + LOCK_SECONDS * 1000);
        }
      }
    });
  };

  const submitReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || resetLeft > 0) return;
    const problem = checkEmail(email);
    setFieldErrors({ email: problem || undefined });
    setError('');
    setInfo('');
    if (problem) return;
    void run(async () => {
      try {
        await onReset(email.trim());
        if (!alive.current) return;
        setInfo(`If ${email.trim()} has an admin account, a reset link is on its way. Check your inbox and the spam folder.`);
        setResetUntil(Date.now() + RESEND_SECONDS * 1000);
      } catch (err) {
        if (alive.current) setError(authMessage(err));
      }
    });
  };

  const sendVerification = () => {
    if (busy || verifyLeft > 0) return;
    setError('');
    setInfo('');
    void run(async () => {
      try {
        await onSendVerification();
        if (!alive.current) return;
        setInfo(`Link sent to ${signedInEmail}. Open it, then come back here.`);
        setVerifyUntil(Date.now() + RESEND_SECONDS * 1000);
      } catch (err) {
        if (alive.current) setError(authMessage(err));
      }
    });
  };

  const checkVerified = () => {
    if (busy) return;
    setError('');
    setInfo('');
    void run(async () => {
      try {
        const ok = await onCheckVerified();
        if (alive.current && !ok) setError('Not verified yet. Open the link in the email first, then press this again.');
      } catch (err) {
        if (alive.current) setError(authMessage(err));
      }
    });
  };

  if (access === 'denied') {
    return (
      <Card>
        <Notice>{signedInEmail} is not an admin account.</Notice>
        <p className="text-center font-body text-body-md text-on-surface-muted">Sign out and use the email the shop owner gave you.</p>
        <button type="button" className={primaryButton} onClick={() => void onSignOut()}>
          Sign out
        </button>
      </Card>
    );
  }

  if (access === 'needsVerification') {
    return (
      <Card>
        {busy && <Loader overlay label="Please wait..." />}
        <div className="flex flex-col gap-1 text-center">
          <h2 className="font-headline text-title-md">Confirm your email</h2>
          <p className="font-body text-body-md text-on-surface-muted">
            One-time step for <strong className="break-all text-on-surface">{signedInEmail}</strong>. We email you a link to prove this address is yours.
          </p>
        </div>
        {error && <Notice>{error}</Notice>}
        {info && <Success>{info}</Success>}
        <button type="button" className={primaryButton} disabled={busy || verifyLeft > 0} onClick={sendVerification}>
          {verifyLeft > 0 ? `Send again in ${verifyLeft}s` : 'Send me the link'}
        </button>
        <button type="button" className={`${primaryButton} !bg-transparent !text-primary border border-primary hover:!bg-primary-container`} disabled={busy} onClick={checkVerified}>
          I have opened the link
        </button>
        <button type="button" className={`${linkButton} self-center`} onClick={() => void onSignOut()}>
          Sign out
        </button>
      </Card>
    );
  }

  const locked = lockLeft > 0;

  return (
    <Card>
      {busy && <Loader overlay label={mode === 'signin' ? 'Signing in...' : 'Sending...'} />}
      <form noValidate onSubmit={mode === 'signin' ? submitSignIn : submitReset} className="flex flex-col gap-4">
        <p className="text-center font-body text-body-md text-on-surface-muted">
          {mode === 'signin' ? 'Sign in to manage your shop.' : 'Enter your admin email and we will send you a link to choose a new password.'}
        </p>

        <label className="flex flex-col gap-1.5 font-label text-label-lg">
          Email
          <input
            type="email"
            name="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            value={email}
            disabled={busy}
            aria-invalid={Boolean(fieldErrors.email)}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldErrors((f) => ({ ...f, email: undefined }));
            }}
            className={input}
            placeholder="you@example.com"
          />
          {fieldErrors.email && <span className="font-body text-body-sm font-normal text-red-700">{fieldErrors.email}</span>}
        </label>

        {mode === 'signin' && (
          <label className="flex flex-col gap-1.5 font-label text-label-lg">
            Password
            <span className="relative block">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                value={password}
                disabled={busy}
                aria-invalid={Boolean(fieldErrors.password)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((f) => ({ ...f, password: undefined }));
                }}
                onKeyUp={(e) => setCapsOn(e.getModifierState('CapsLock'))}
                onBlur={() => setCapsOn(false)}
                className={`${input} pr-20`}
              />
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-2 cursor-pointer px-2 font-label text-label-sm text-primary"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
            {capsOn && <span className="font-body text-body-sm font-normal text-amber-700">Caps Lock is on.</span>}
            {fieldErrors.password && <span className="font-body text-body-sm font-normal text-red-700">{fieldErrors.password}</span>}
          </label>
        )}

        {error && <Notice>{error}</Notice>}
        {locked && <Notice>Too many wrong tries. You can try again in {lockLeft}s.</Notice>}
        {info && <Success>{info}</Success>}

        <button type="submit" className={primaryButton} disabled={busy || (mode === 'signin' ? locked : resetLeft > 0)}>
          {mode === 'signin' ? 'Sign in' : resetLeft > 0 ? `Send again in ${resetLeft}s` : 'Send reset link'}
        </button>

        <button type="button" className={`${linkButton} self-center`} onClick={() => switchMode(mode === 'signin' ? 'reset' : 'signin')}>
          {mode === 'signin' ? 'Forgot password?' : 'Back to sign in'}
        </button>
      </form>
    </Card>
  );
}

import { isAdminEmail } from './admins';

/** What the signed-in person is allowed to see. */
export type Access = 'checking' | 'signedOut' | 'denied' | 'needsVerification' | 'admin';

/** Only a listed email whose address has been verified gets into the admin. */
export function getAccess(
  user: { email: string | null; emailVerified: boolean } | null,
  rawAdminList?: string,
): Exclude<Access, 'checking'> {
  if (!user) return 'signedOut';
  if (!isAdminEmail(user.email, rawAdminList)) return 'denied';
  return user.emailVerified ? 'admin' : 'needsVerification';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function checkEmail(value: string): string {
  const email = value.trim();
  if (!email) return 'Enter your email.';
  if (email.length > 120 || !EMAIL_RE.test(email)) return 'That email address does not look right.';
  return '';
}

export function checkPassword(value: string): string {
  if (!value) return 'Enter your password.';
  return '';
}

export function errorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
}

/** Plain-language message for a Firebase sign-in problem. Never says which half (email or password) was wrong. */
export function authMessage(err: unknown): string {
  switch (errorCode(err)) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is wrong. Check both and try again, or use "Forgot password".';
    case 'auth/invalid-email':
      return 'That email address does not look right.';
    case 'auth/missing-password':
      return 'Enter your password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes, or reset your password.';
    case 'auth/network-request-failed':
      return 'No internet connection. Check your network and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Ask the shop owner.';
    case 'auth/operation-not-allowed':
      return 'Email and password sign-in is not turned on yet. Turn it on in Firebase: Authentication > Sign-in method.';
    case 'auth/unauthorized-domain':
      return 'This website address is not allowed yet. Add it in Firebase: Authentication > Settings > Authorized domains.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

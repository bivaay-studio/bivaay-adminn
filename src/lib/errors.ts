export function friendly(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err);
  if (/offline|unavailable|network|failed to fetch/i.test(m)) return 'No internet connection. Nothing was saved. Check your network and try again.';
  if (/permission/i.test(m)) return 'This account is not allowed to make changes. Sign in with an admin account.';
  if (/quota|resource-exhausted/i.test(m)) return 'Database daily limit reached. Please try again later.';
  if (/longer than|exceeds|too large/i.test(m)) return 'The photos are too large. Please use smaller photos.';
  return m.startsWith('{') ? 'Something went wrong and nothing was saved. Please try again.' : m;
}

/**
 * Who may use the admin. VITE_ADMIN_EMAIL holds one email address, or several separated by commas:
 *   VITE_ADMIN_EMAIL=owner@gmail.com,partner@gmail.com
 * The same addresses must also be listed in firestore.rules (isAdmin), which is what actually protects the data.
 */
export function parseAdminList(raw: string | undefined): string[] {
  return String(raw ?? '')
    .split(/[,\s;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined, raw: string | undefined = import.meta.env.VITE_ADMIN_EMAIL): boolean {
  return Boolean(email) && parseAdminList(raw).includes(String(email).trim().toLowerCase());
}

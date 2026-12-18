/**
 * Turns what the admin types ("+91 98765 43210", "098765 43210", "9876543210") into digits with country code.
 * A plain 10-digit number is treated as Indian (91 added). Empty input clears the number.
 * Throws a readable message when the number cannot be right.
 */
export function normalizeWhatsApp(input: string): string {
  let digits = input.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length < 11 || digits.length > 15) {
    throw new Error('Enter the full WhatsApp number with country code, for example 91 98765 43210.');
  }
  return digits;
}

/** "919876543210" -> "+91 98765 43210" */
export const formatWhatsApp = (digits: string) =>
  /^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;

export const whatsAppLink = (digits: string) => `https://wa.me/${digits}`;

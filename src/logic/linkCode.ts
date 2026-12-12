/** Telegram link codes: created by the app, consumed by the worker. Shared so both agree on format and lifetime. */
export const LINK_TTL_MS = 60 * 60_000;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateLinkCode(rand: () => number): string {
  return Array.from({ length: 8 }, () => ALPHABET[Math.floor(rand() * ALPHABET.length)]).join('');
}

export const SAFE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function normalizeCodeInput(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

export function formatRedeemCodeInput(raw: string): string {
  const cleaned = normalizeCodeInput(raw).slice(0, 8);
  if (cleaned.length <= 4) return cleaned;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
}

export function isValidRedeemCode(raw: string): boolean {
  const cleaned = normalizeCodeInput(raw);
  if (cleaned.length !== 8) return false;
  return Array.from(cleaned).every((ch) => SAFE_ALPHABET.includes(ch));
}

export function isValidPublishInput(raw: string): boolean {
  const cleaned = normalizeCodeInput(raw);
  if (cleaned.length < 4 || cleaned.length > 24) return false;
  return /^[A-Z0-9]+$/.test(cleaned);
}

export function normalizeEditTokenInput(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase().slice(0, 6);
}

export function isValidEditToken(raw: string): boolean {
  const cleaned = normalizeEditTokenInput(raw);
  if (cleaned.length !== 6) return false;
  return Array.from(cleaned).every((ch) => SAFE_ALPHABET.includes(ch));
}

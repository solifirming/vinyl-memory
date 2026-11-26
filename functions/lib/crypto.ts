import {
  EDIT_TOKEN_LENGTH,
  REDEEM_CODE_LENGTH,
  SAFE_ALPHABET,
  SLUG_ALPHABET,
  SLUG_LENGTH,
} from './constants';
import { ApiError } from './types';

const encoder = new TextEncoder();

export function randomFromAlphabet(length: number, alphabet: string): string {
  const n = alphabet.length;
  const maxValid = Math.floor(256 / n) * n;
  const chars: string[] = [];

  while (chars.length < length) {
    const batch = new Uint8Array(Math.max(16, (length - chars.length) * 2));
    crypto.getRandomValues(batch);
    for (const byte of batch) {
      if (byte < maxValid) {
        chars.push(alphabet[byte % n]);
        if (chars.length === length) break;
      }
    }
  }
  return chars.join('');
}

export function generateRedeemCode(): string {
  return randomFromAlphabet(REDEEM_CODE_LENGTH, SAFE_ALPHABET);
}

export function formatRedeemCode(normalized: string): string {
  if (normalized.length !== REDEEM_CODE_LENGTH) return normalized;
  return `${normalized.slice(0, 4)}-${normalized.slice(4)}`;
}

export function normalizeRedeemCode(input: string): string {
  if (typeof input !== 'string') {
    throw new ApiError(400, 'INVALID_CODE', '兑换码格式不正确');
  }
  const cleaned = input.replace(/[\s-]+/g, '').toUpperCase();
  if (cleaned.length !== REDEEM_CODE_LENGTH) {
    throw new ApiError(400, 'INVALID_CODE', '兑换码长度必须为 8 位');
  }
  for (const ch of cleaned) {
    if (!SAFE_ALPHABET.includes(ch)) {
      throw new ApiError(400, 'INVALID_CODE', '兑换码包含无效字符（注意不含数字 0 和 1）');
    }
  }
  return cleaned;
}

export function generateSlug(): string {
  return randomFromAlphabet(SLUG_LENGTH, SLUG_ALPHABET);
}

export function generateSaltHex(bytes = 16): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return bytesToHex(new Uint8Array(digest));
}

export async function createSaltedHash(secret: string): Promise<{ salt: string; hash: string }> {
  const salt = generateSaltHex(16);
  const hash = await sha256Hex(`${salt}:${secret}`);
  return { salt, hash };
}

export async function verifySaltedHash(
  secret: string,
  salt: string,
  expectedHash: string,
): Promise<boolean> {
  if (!secret || !salt || !expectedHash) return false;
  const computed = await sha256Hex(`${salt}:${secret}`);
  return constantTimeEqual(computed, expectedHash);
}

export async function deriveEditToken(
  adminSecret: string,
  slug: string,
  requestId: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(adminSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(`edit:${slug}:${requestId}`),
  );
  const bytes = new Uint8Array(sig);
  const chars: string[] = [];
  for (let i = 0; i < EDIT_TOKEN_LENGTH; i++) {
    chars.push(SAFE_ALPHABET[bytes[i] % SAFE_ALPHABET.length]);
  }
  return chars.join('');
}

export function constantTimeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i++) {
    const x = i < ab.length ? ab[i] : 0;
    const y = i < bb.length ? bb[i] : 0;
    diff |= x ^ y;
  }
  return diff === 0;
}

import { describe, expect, it } from 'vitest';
import { SAFE_ALPHABET } from '../functions/lib/constants';
import {
  constantTimeEqual,
  createSaltedHash,
  deriveEditToken,
  formatRedeemCode,
  generateRedeemCode,
  generateSlug,
  normalizeRedeemCode,
  verifySaltedHash,
} from '../functions/lib/crypto';
import { ApiError } from '../functions/lib/types';

describe('codeAndCrypto', () => {
  it('generates 8-char codes exclusively from the 31-char safe alphabet (no 0/O/1/I/L)', () => {
    expect(SAFE_ALPHABET.length).toBe(31);
    for (const forbidden of ['0', 'O', '1', 'I', 'L']) {
      expect(SAFE_ALPHABET.includes(forbidden)).toBe(false);
    }

    for (let i = 0; i < 200; i++) {
      const code = generateRedeemCode();
      expect(code).toHaveLength(8);
      for (const ch of code) {
        expect(SAFE_ALPHABET.includes(ch)).toBe(true);
      }
      const formatted = formatRedeemCode(code);
      expect(formatted).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
      expect(normalizeRedeemCode(formatted.toLowerCase())).toBe(code);
    }
  });

  it('rejects malformed redeem codes and ambiguous characters', () => {
    expect(() => normalizeRedeemCode('ABCD-EFG0')).toThrow(ApiError);
    expect(() => normalizeRedeemCode('ABCD-EFGO')).toThrow(ApiError);
    expect(() => normalizeRedeemCode('ABCD-EFG1')).toThrow(ApiError);
    expect(() => normalizeRedeemCode('ABCD-EFGI')).toThrow(ApiError);
    expect(() => normalizeRedeemCode('ABCD-EFGL')).toThrow(ApiError);
    expect(() => normalizeRedeemCode('ABC')).toThrow(ApiError);
  });

  it('generates 10-char non-traversable lowercase slugs', () => {
    const slug = generateSlug();
    expect(slug).toHaveLength(10);
    expect(slug).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{10}$/);
  });

  it('derives deterministic 6-char editToken via HMAC-SHA256', async () => {
    const t1 = await deriveEditToken('secret-key', 'abcd2345ef', 'req-11111111');
    const t2 = await deriveEditToken('secret-key', 'abcd2345ef', 'req-11111111');
    const t3 = await deriveEditToken('secret-key', 'abcd2345ef', 'req-22222222');

    expect(t1).toHaveLength(6);
    expect(t1).toBe(t2);
    expect(t1).not.toBe(t3);
    for (const ch of t1) {
      expect(SAFE_ALPHABET.includes(ch)).toBe(true);
    }
  });

  it('verifies salted hashes and performs constant-time comparison', async () => {
    const { salt, hash } = await createSaltedHash('1018');
    expect(await verifySaltedHash('1018', salt, hash)).toBe(true);
    expect(await verifySaltedHash('1019', salt, hash)).toBe(false);
    expect(constantTimeEqual('abc123', 'abc123')).toBe(true);
    expect(constantTimeEqual('abc123', 'abc124')).toBe(false);
    expect(constantTimeEqual('abc123', 'abc12')).toBe(false);
  });
});

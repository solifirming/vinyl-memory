import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../functions/lib/constants';
import { ERROR_MESSAGES, mapErrorMessage } from '../src/lib/api';
import {
  formatRedeemCodeInput,
  isValidEditToken,
  isValidRedeemCode,
  normalizeEditTokenInput,
} from '../src/lib/codeFormat';

describe('posterAndCompressAndClientHelpers', () => {
  it('formats 8-char redeem codes and validates edit tokens cleanly', () => {
    expect(formatRedeemCodeInput('abcd efgh')).toBe('ABCD-EFGH');
    expect(formatRedeemCodeInput('abcdefgh999')).toBe('ABCD-EFGH');
    expect(isValidRedeemCode('ABCD-EFGH')).toBe(true);
    expect(isValidRedeemCode('ABCD-EFG0')).toBe(false);
    expect(normalizeEditTokenInput(' ab-cd23 ')).toBe('ABCD23');
    expect(isValidEditToken('ABCD23')).toBe(true);
    expect(isValidEditToken('ABCD2I')).toBe(false);
  });

  it('maps every backend error code to non-empty Chinese copy', () => {
    for (const code of ERROR_CODES) {
      expect(ERROR_MESSAGES[code]).toBeTruthy();
      expect(mapErrorMessage(code)).toBe(ERROR_MESSAGES[code]);
    }
    expect(mapErrorMessage('UNKNOWN_CODE')).toBe(ERROR_MESSAGES.INTERNAL_ERROR);
  });
});

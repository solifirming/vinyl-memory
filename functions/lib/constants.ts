export const SAFE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const SLUG_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

export const REDEEM_CODE_LENGTH = 8;
export const SLUG_LENGTH = 10;
export const EDIT_TOKEN_LENGTH = 6;

export const MAX_ALBUM_BYTES = 1_887_436; // 1.8 MiB
export const MAX_AUDIO_BYTES = 1_572_864; // 1.5 MiB

export const MIN_PHOTOS = 1;
export const MAX_PHOTOS = 8;
export const MAX_TITLE_LEN = 60;
export const MAX_SUBTITLE_LEN = 120;
export const MAX_DATE_LEN = 30;
export const MAX_CATALOG_LEN = 24;
export const MAX_CAPTION_LEN = 120;
export const MAX_LETTER_LEN = 2000;

export const EDIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const INITIAL_EDITS = 3;
export const MAX_ADMIN_CODE_BATCH = 100;

export const THEME_IDS = ['walnut', 'linen', 'midnight'] as const;
export const BUILTIN_TRACK_IDS = [
  'warm-guitar',
  'late-piano',
  'music-box',
  'rainy-lofi',
  'ukulele-breeze',
  'hearth-strings',
] as const;

export const AUDIO_MODES = ['builtin', 'custom_a', 'custom_b'] as const;

export const ALLOWED_IMAGE_MIMES = [
  'image/webp',
  'image/jpeg',
  'image/png',
] as const;

export const ALLOWED_AUDIO_MIMES = [
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/wav',
  'audio/webm',
  'audio/ogg',
] as const;

export const ERROR_CODES = [
  'INVALID_CODE',
  'CODE_ALREADY_USED',
  'PAYLOAD_TOO_LARGE',
  'INVALID_MEDIA_TYPE',
  'ALBUM_NOT_FOUND',
  'PASSCODE_INCORRECT',
  'EDIT_UNAUTHORIZED',
  'EDIT_EXPIRED',
  'NO_EDITS_LEFT',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;

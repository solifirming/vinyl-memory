import type {
  AUDIO_MODES,
  BUILTIN_TRACK_IDS,
  ERROR_CODES,
  THEME_IDS,
} from './constants';

export type ThemeId = (typeof THEME_IDS)[number];
export type BuiltinTrackId = (typeof BUILTIN_TRACK_IDS)[number];
export type AudioMode = (typeof AUDIO_MODES)[number];
export type ErrorCode = (typeof ERROR_CODES)[number];

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface PhotoCardInput {
  id: string;
  imageDataUrl: string;
  caption: string;
  dateLabel: string;
}

export interface AlbumInput {
  themeId: ThemeId;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  photos: PhotoCardInput[];
  audioMode: AudioMode;
  builtinTrackId: BuiltinTrackId;
  sideBTitle: string;
  sideBLetter: string;
  sideBPasscode?: string | null;
}

export interface AudioUploadInput {
  mimeType: string;
  base64: string;
}

export interface CodeRecord {
  status: 'unused' | 'used';
  slug?: string;
  requestId?: string;
  createdAt: string;
  usedAt?: string;
}

export interface PassphraseRecord {
  passphrase: string;
  dailyLimit: number;
  enabled: boolean;
  updatedAt: string;
}

export interface StoredAlbumRecord {
  slug: string;
  themeId: ThemeId;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  photos: PhotoCardInput[];
  audioMode: AudioMode;
  builtinTrackId: BuiltinTrackId;
  hasCustomAudio: boolean;
  audioVersion: number;
  sideBTitle: string;
  sideBLetter: string;
  hasSideBPasscode: boolean;
  sideBPasscodeSalt?: string;
  sideBPasscodeHash?: string;
  editTokenSalt: string;
  editTokenHash: string;
  editsRemaining: number;
  editExpiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAlbumView {
  slug: string;
  themeId: ThemeId;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  photos: PhotoCardInput[];
  audioMode: AudioMode;
  builtinTrackId: BuiltinTrackId;
  hasCustomAudio: boolean;
  audioVersion: number;
  sideBTitle: string;
  hasSideBPasscode: boolean;
  sideBLetter: string | null;
  editExpiresAt: string;
  createdAt: string;
}

export interface EditableAlbumView {
  slug: string;
  themeId: ThemeId;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  photos: PhotoCardInput[];
  audioMode: AudioMode;
  builtinTrackId: BuiltinTrackId;
  hasCustomAudio: boolean;
  audioVersion: number;
  sideBTitle: string;
  sideBLetter: string;
  hasSideBPasscode: boolean;
  editsRemaining: number;
  editExpiresAt: string;
}

export interface StoredAudio {
  bytes: ArrayBuffer;
  contentType: string;
  byteLength: number;
}

export interface PublishRequestBody {
  code: string;
  requestId: string;
  album: AlbumInput;
  audio?: AudioUploadInput | null;
}

export interface UpdateAlbumRequestBody {
  editToken: string;
  album: AlbumInput;
  audioAction?: 'keep' | 'replace' | 'remove';
  audio?: AudioUploadInput | null;
  passcodeAction?: 'keep' | 'set' | 'clear';
}

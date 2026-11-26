export type ThemeId = 'walnut' | 'linen' | 'midnight';

export type BuiltinTrackId =
  | 'warm-guitar'
  | 'late-piano'
  | 'music-box'
  | 'rainy-lofi'
  | 'ukulele-breeze'
  | 'hearth-strings';

export type AudioMode = 'builtin' | 'custom_a' | 'custom_b';

export type ErrorCode =
  | 'INVALID_CODE'
  | 'CODE_ALREADY_USED'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_MEDIA_TYPE'
  | 'ALBUM_NOT_FOUND'
  | 'PASSCODE_INCORRECT'
  | 'EDIT_UNAUTHORIZED'
  | 'EDIT_EXPIRED'
  | 'NO_EDITS_LEFT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface PhotoCardItem {
  id: string;
  imageDataUrl: string;
  caption: string;
  dateLabel: string;
}

export interface AlbumDraft {
  themeId: ThemeId;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  photos: PhotoCardItem[];
  audioMode: AudioMode;
  builtinTrackId: BuiltinTrackId;
  customAudioDataUrl?: string | null;
  customAudioMimeType?: string | null;
  customAudioName?: string | null;
  sideBTitle: string;
  sideBLetter: string;
  sideBPasscode: string;
}

export interface PublicAlbum {
  slug: string;
  themeId: ThemeId;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  photos: PhotoCardItem[];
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

export interface EditableAlbumResponse {
  slug: string;
  themeId: ThemeId;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  photos: PhotoCardItem[];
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

export interface PublishSuccessResponse {
  slug: string;
  url: string;
  editToken: string;
  editExpiresAt: string;
  editsRemaining: number;
  idempotent: boolean;
}

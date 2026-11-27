import type {
  CodeRecord,
  PassphraseRecord,
  StoredAlbumRecord,
  StoredAudio,
} from '../types';

export interface StorageAdapter {
  getCode(normalizedCode: string): Promise<CodeRecord | null>;
  putCode(normalizedCode: string, record: CodeRecord): Promise<void>;

  getPassphraseConfig(): Promise<PassphraseRecord | null>;
  putPassphraseConfig(record: PassphraseRecord): Promise<void>;
  getPassphraseUsage(dateKey: string): Promise<number>;
  putPassphraseUsage(dateKey: string, count: number): Promise<void>;
  getPassphraseRequest(requestId: string): Promise<string | null>;
  putPassphraseRequest(requestId: string, slug: string): Promise<void>;

  getAlbum(slug: string): Promise<StoredAlbumRecord | null>;
  putAlbum(slug: string, record: StoredAlbumRecord): Promise<void>;
  deleteAlbum(slug: string): Promise<void>;

  getAudio(slug: string): Promise<StoredAudio | null>;
  putAudio(slug: string, audio: StoredAudio): Promise<void>;
  deleteAudio(slug: string): Promise<void>;
}

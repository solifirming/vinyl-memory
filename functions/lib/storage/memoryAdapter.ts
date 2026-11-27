import type {
  CodeRecord,
  PassphraseRecord,
  StoredAlbumRecord,
  StoredAudio,
} from '../types';
import type { StorageAdapter } from './adapter';

export class InMemoryStorageAdapter implements StorageAdapter {
  readonly codes = new Map<string, CodeRecord>();
  passphraseConfig: PassphraseRecord | null = null;
  readonly passphraseUsage = new Map<string, number>();
  readonly passphraseRequests = new Map<string, string>();
  readonly albums = new Map<string, StoredAlbumRecord>();
  readonly audios = new Map<string, StoredAudio>();

  failOnPutCode = false;
  failOnPutAlbum = false;
  failOnPutAudio = false;

  async getCode(normalizedCode: string): Promise<CodeRecord | null> {
    const rec = this.codes.get(normalizedCode);
    return rec ? structuredClone(rec) : null;
  }

  async putCode(normalizedCode: string, record: CodeRecord): Promise<void> {
    if (this.failOnPutCode) {
      throw new Error('Simulated KV failure on putCode');
    }
    this.codes.set(normalizedCode, structuredClone(record));
  }

  async getPassphraseConfig(): Promise<PassphraseRecord | null> {
    return this.passphraseConfig ? structuredClone(this.passphraseConfig) : null;
  }

  async putPassphraseConfig(record: PassphraseRecord): Promise<void> {
    this.passphraseConfig = structuredClone(record);
  }

  async getPassphraseUsage(dateKey: string): Promise<number> {
    return this.passphraseUsage.get(dateKey) ?? 0;
  }

  async putPassphraseUsage(dateKey: string, count: number): Promise<void> {
    this.passphraseUsage.set(dateKey, count);
  }

  async getPassphraseRequest(requestId: string): Promise<string | null> {
    return this.passphraseRequests.get(requestId) ?? null;
  }

  async putPassphraseRequest(requestId: string, slug: string): Promise<void> {
    this.passphraseRequests.set(requestId, slug);
  }

  async getAlbum(slug: string): Promise<StoredAlbumRecord | null> {
    const rec = this.albums.get(slug);
    return rec ? structuredClone(rec) : null;
  }

  async putAlbum(slug: string, record: StoredAlbumRecord): Promise<void> {
    if (this.failOnPutAlbum) {
      throw new Error('Simulated KV failure on putAlbum');
    }
    this.albums.set(slug, structuredClone(record));
  }

  async deleteAlbum(slug: string): Promise<void> {
    this.albums.delete(slug);
  }

  async getAudio(slug: string): Promise<StoredAudio | null> {
    const audio = this.audios.get(slug);
    if (!audio) return null;
    return {
      bytes: audio.bytes.slice(0),
      contentType: audio.contentType,
      byteLength: audio.byteLength,
    };
  }

  async putAudio(slug: string, audio: StoredAudio): Promise<void> {
    if (this.failOnPutAudio) {
      throw new Error('Simulated KV failure on putAudio');
    }
    this.audios.set(slug, {
      bytes: audio.bytes.slice(0),
      contentType: audio.contentType,
      byteLength: audio.byteLength,
    });
  }

  async deleteAudio(slug: string): Promise<void> {
    this.audios.delete(slug);
  }
}

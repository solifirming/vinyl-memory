import type { CodeRecord, StoredAlbumRecord, StoredAudio } from '../types';
import type { StorageAdapter } from './adapter';

export class InMemoryStorageAdapter implements StorageAdapter {
  readonly codes = new Map<string, CodeRecord>();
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

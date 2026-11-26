import type { CodeRecord, StoredAlbumRecord, StoredAudio } from '../types';
import type { StorageAdapter } from './adapter';

interface AudioMetadata {
  contentType?: string;
  byteLength?: number;
}

export class KvStorageAdapter implements StorageAdapter {
  private readonly kv: KVNamespace;

  constructor(kv: KVNamespace) {
    this.kv = kv;
  }

  async getCode(normalizedCode: string): Promise<CodeRecord | null> {
    return this.kv.get<CodeRecord>(`code:${normalizedCode}`, 'json');
  }

  async putCode(normalizedCode: string, record: CodeRecord): Promise<void> {
    await this.kv.put(`code:${normalizedCode}`, JSON.stringify(record));
  }

  async getAlbum(slug: string): Promise<StoredAlbumRecord | null> {
    return this.kv.get<StoredAlbumRecord>(`album:${slug}`, 'json');
  }

  async putAlbum(slug: string, record: StoredAlbumRecord): Promise<void> {
    await this.kv.put(`album:${slug}`, JSON.stringify(record));
  }

  async deleteAlbum(slug: string): Promise<void> {
    await this.kv.delete(`album:${slug}`);
  }

  async getAudio(slug: string): Promise<StoredAudio | null> {
    const result = await this.kv.getWithMetadata<AudioMetadata>(
      `audio:${slug}`,
      'arrayBuffer',
    );
    if (!result.value) return null;
    return {
      bytes: result.value,
      contentType: result.metadata?.contentType ?? 'audio/mpeg',
      byteLength: result.metadata?.byteLength ?? result.value.byteLength,
    };
  }

  async putAudio(slug: string, audio: StoredAudio): Promise<void> {
    await this.kv.put(`audio:${slug}`, audio.bytes, {
      metadata: {
        contentType: audio.contentType,
        byteLength: audio.byteLength,
      },
    });
  }

  async deleteAudio(slug: string): Promise<void> {
    await this.kv.delete(`audio:${slug}`);
  }
}

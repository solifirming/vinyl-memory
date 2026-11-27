import type {
  CodeRecord,
  PassphraseRecord,
  StoredAlbumRecord,
  StoredAudio,
} from '../types';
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

  async getPassphraseConfig(): Promise<PassphraseRecord | null> {
    return this.kv.get<PassphraseRecord>('passphrase:config', 'json');
  }

  async putPassphraseConfig(record: PassphraseRecord): Promise<void> {
    await this.kv.put('passphrase:config', JSON.stringify(record));
  }

  async getPassphraseUsage(dateKey: string): Promise<number> {
    const rec = await this.kv.get<{ count?: number }>(
      `passphrase:usage:${dateKey}`,
      'json',
    );
    return typeof rec?.count === 'number' ? rec.count : 0;
  }

  async putPassphraseUsage(dateKey: string, count: number): Promise<void> {
    await this.kv.put(
      `passphrase:usage:${dateKey}`,
      JSON.stringify({ count }),
      { expirationTtl: 14 * 24 * 60 * 60 },
    );
  }

  async getPassphraseRequest(requestId: string): Promise<string | null> {
    const rec = await this.kv.get<{ slug?: string }>(
      `passphrase:req:${requestId}`,
      'json',
    );
    return rec?.slug ?? null;
  }

  async putPassphraseRequest(requestId: string, slug: string): Promise<void> {
    await this.kv.put(
      `passphrase:req:${requestId}`,
      JSON.stringify({ slug }),
      { expirationTtl: 7 * 24 * 60 * 60 },
    );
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

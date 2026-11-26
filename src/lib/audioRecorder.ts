export const MAX_RECORD_SECONDS = 60;
export const MAX_AUDIO_FILE_BYTES = 1_572_864; // 1.5 MiB

export interface AudioPayloadResult {
  dataUrl: string;
  mimeType: string;
  base64: string;
  name: string;
}

const ALLOWED_EXT_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  wav: 'audio/wav',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
};

export function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

function resolveMimeType(file: Blob, fileName?: string): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw === 'audio/x-m4a') return 'audio/mp4';
  if (
    raw === 'audio/mpeg' ||
    raw === 'audio/mp4' ||
    raw === 'audio/wav' ||
    raw === 'audio/webm' ||
    raw === 'audio/ogg'
  ) {
    return raw;
  }
  if (fileName) {
    const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
    if (ALLOWED_EXT_MIME[ext]) return ALLOWED_EXT_MIME[ext];
  }
  return '';
}

export async function blobToAudioPayload(
  blob: Blob,
  name: string,
): Promise<AudioPayloadResult> {
  if (blob.size === 0) {
    throw new Error('音频文件为空，请重新选择或录制');
  }
  if (blob.size > MAX_AUDIO_FILE_BYTES) {
    throw new Error('音频文件不能超过 1.5 MB（建议剪辑在 60 秒以内）');
  }
  const mimeType = resolveMimeType(blob, name);
  if (!mimeType) {
    throw new Error('不支持的音频格式，请选择 MP3、M4A、WAV、WebM 或 OGG 文件');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('读取音频文件失败'));
      }
    };
    reader.onerror = () => reject(new Error('读取音频文件失败'));
    reader.readAsDataURL(blob);
  });

  const base64 = dataUrl.includes('base64,') ? dataUrl.split('base64,')[1] : '';
  return {
    dataUrl: `data:${mimeType};base64,${base64}`,
    mimeType,
    base64,
    name,
  };
}

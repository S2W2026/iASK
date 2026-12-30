import { PDF_CHUNK_SIZE } from './defaults';

export function chunkBase64(dataUrl: string, chunkSize = PDF_CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += chunkSize) {
    chunks.push(dataUrl.slice(i, i + chunkSize));
  }
  return chunks;
}

export function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const trimmed = String(dataUrl || '').trim();
  if (!trimmed) {
    throw new Error('PDF data is empty.');
  }

  let mime = 'application/pdf';
  let base64 = trimmed;

  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Malformed PDF data URL.');
    }
    const header = trimmed.slice(0, commaIdx);
    const mimeMatch = header.match(/^data:([^;,\s]+)/i);
    if (mimeMatch?.[1]) {
      mime = mimeMatch[1];
    }
    base64 = trimmed.slice(commaIdx + 1);
  }

  // Strip whitespace/newlines and normalize URL-safe base64 if present
  const cleanBase64 = base64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded =
    cleanBase64.length % 4 === 0
      ? cleanBase64
      : cleanBase64.padEnd(cleanBase64.length + (4 - (cleanBase64.length % 4)), '=');

  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, mime };
}

export function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // "%PDF-" in ASCII
  return (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export function bytesToBlobUrl(bytes: Uint8Array, mime = 'application/pdf'): string {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });
  return URL.createObjectURL(blob);
}

export function dataUrlToBlobUrl(dataUrl: string): string {
  const { bytes, mime } = dataUrlToBytes(dataUrl);
  return bytesToBlobUrl(bytes, mime);
}

export function downloadCSV(filename: string, rows: Array<Array<string | number | undefined | null>>): void {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          return s.includes(',') || s.includes('"') || s.includes('\n')
            ? `"${s.replace(/"/g, '""')}"`
            : s;
        })
        .join(','),
    )
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadJSON(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function triggerFileDownload(url: string, fileName: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

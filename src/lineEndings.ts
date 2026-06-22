const BINARY_CHECK_BYTES = 8192;

export function isBinary(buffer: Buffer): boolean {
  const slice = buffer.slice(0, BINARY_CHECK_BYTES);
  return slice.includes(0x00);
}

export type LineEnding = 'lf' | 'crlf' | 'mixed';

export function detectLineEnding(content: string): LineEnding {
  const crlfCount = (content.match(/\r\n/g) ?? []).length;
  // Count lone \n (not preceded by \r)
  const lfCount = (content.match(/(?<!\r)\n/g) ?? []).length;

  if (crlfCount > 0 && lfCount > 0) return 'mixed';
  if (crlfCount > 0) return 'crlf';
  return 'lf';
}

export function convertLineEnding(content: string, to: 'lf' | 'crlf'): string {
  // Normalize all endings to \n first
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (to === 'crlf') {
    return normalized.replace(/\n/g, '\r\n');
  }
  return normalized;
}

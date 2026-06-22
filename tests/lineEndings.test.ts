import { describe, it, expect } from 'vitest';
import { isBinary, detectLineEnding, convertLineEnding } from '../src/lineEndings';

describe('isBinary', () => {
  it('returns false for plain text', () => {
    expect(isBinary(Buffer.from('hello\nworld\n'))).toBe(false);
  });

  it('returns true when null byte present', () => {
    const buf = Buffer.from([0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x00, 0x57]);
    expect(isBinary(buf)).toBe(true);
  });

  it('returns false for CRLF text', () => {
    expect(isBinary(Buffer.from('line1\r\nline2\r\n'))).toBe(false);
  });

  it('only checks first 8192 bytes', () => {
    const safe = Buffer.alloc(8192, 65); // 'A' * 8192
    const nullAfter = Buffer.from([0x00]);
    const combined = Buffer.concat([safe, nullAfter]);
    expect(isBinary(combined)).toBe(false);
  });

  it('returns false for empty buffer', () => {
    expect(isBinary(Buffer.alloc(0))).toBe(false);
  });
});

describe('detectLineEnding', () => {
  it('detects LF-only', () => {
    expect(detectLineEnding('line1\nline2\n')).toBe('lf');
  });

  it('detects CRLF-only', () => {
    expect(detectLineEnding('line1\r\nline2\r\n')).toBe('crlf');
  });

  it('detects mixed endings', () => {
    expect(detectLineEnding('line1\r\nline2\nline3\r\n')).toBe('mixed');
  });

  it('returns lf for empty string', () => {
    expect(detectLineEnding('')).toBe('lf');
  });

  it('returns lf for string with no newlines', () => {
    expect(detectLineEnding('no newlines here')).toBe('lf');
  });
});

describe('convertLineEnding', () => {
  it('converts CRLF to LF', () => {
    expect(convertLineEnding('line1\r\nline2\r\n', 'lf')).toBe('line1\nline2\n');
  });

  it('converts LF to CRLF', () => {
    expect(convertLineEnding('line1\nline2\n', 'crlf')).toBe('line1\r\nline2\r\n');
  });

  it('converts mixed to LF', () => {
    expect(convertLineEnding('line1\r\nline2\nline3\r\n', 'lf')).toBe('line1\nline2\nline3\n');
  });

  it('converts mixed to CRLF', () => {
    expect(convertLineEnding('line1\r\nline2\nline3\r\n', 'crlf')).toBe(
      'line1\r\nline2\r\nline3\r\n'
    );
  });

  it('does not double-convert CRLF when targeting CRLF', () => {
    const result = convertLineEnding('line1\r\nline2\r\n', 'crlf');
    expect(result).toBe('line1\r\nline2\r\n');
    expect(result).not.toContain('\r\r\n');
  });

  it('handles empty string', () => {
    expect(convertLineEnding('', 'lf')).toBe('');
    expect(convertLineEnding('', 'crlf')).toBe('');
  });

  it('handles lone \\r (old Mac line endings)', () => {
    expect(convertLineEnding('line1\rline2\r', 'lf')).toBe('line1\nline2\n');
    expect(convertLineEnding('line1\rline2\r', 'crlf')).toBe('line1\r\nline2\r\n');
  });
});

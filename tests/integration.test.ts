import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execSync } from 'child_process';
import { resolveBaseBranch, getChangedFiles } from '../src/git';
import { isBinary, detectLineEnding, convertLineEnding } from '../src/lineEndings';

let tmpDir: string;

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lecvt-integration-'));

  execSync('git init', { cwd: tmpDir });
  execSync('git config user.email "test@test.com"', { cwd: tmpDir });
  execSync('git config user.name "Test"', { cwd: tmpDir });

  // Initial commit on main
  fs.writeFileSync(path.join(tmpDir, 'base.txt'), 'line1\nline2\n');
  execSync('git add .', { cwd: tmpDir });
  execSync('git commit -m "initial"', { cwd: tmpDir });

  // Add a file with mixed line endings (not committed to base)
  fs.writeFileSync(path.join(tmpDir, 'mixed.txt'), 'line1\r\nline2\nline3\r\n');
  execSync('git add .', { cwd: tmpDir });
  execSync('git commit -m "add mixed file"', { cwd: tmpDir });
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('integration: full flow', () => {
  it('detects main or master branch', async () => {
    const branch = await resolveBaseBranch(tmpDir);
    expect(['main', 'master']).toContain(branch);
  });

  it('finds changed files between initial commit and HEAD', async () => {
    const files = await getChangedFiles('HEAD~1', tmpDir);
    expect(files.some((f) => f.endsWith('mixed.txt'))).toBe(true);
  });

  it('detects mixed line endings in the committed file', () => {
    const content = fs.readFileSync(path.join(tmpDir, 'mixed.txt'), 'utf8');
    expect(detectLineEnding(content)).toBe('mixed');
  });

  it('converts mixed file to LF correctly', () => {
    const content = fs.readFileSync(path.join(tmpDir, 'mixed.txt'), 'utf8');
    const converted = convertLineEnding(content, 'lf');
    expect(detectLineEnding(converted)).toBe('lf');
    expect(converted).not.toContain('\r');
  });

  it('converts mixed file to CRLF correctly', () => {
    const content = fs.readFileSync(path.join(tmpDir, 'mixed.txt'), 'utf8');
    const converted = convertLineEnding(content, 'crlf');
    expect(detectLineEnding(converted)).toBe('crlf');
    expect(converted).not.toMatch(/(?<!\r)\n/);
  });

  it('does not flag base.txt as binary', () => {
    const buf = fs.readFileSync(path.join(tmpDir, 'base.txt'));
    expect(isBinary(buf)).toBe(false);
  });
});

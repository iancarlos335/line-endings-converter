import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync, execSync } from 'child_process';
import { resolveBaseBranch, getChangedFiles } from '../src/git';
import { isBinary, detectLineEnding, convertLineEnding } from '../src/lineEndings';

let tmpDir: string;
const cliEntry = path.resolve(process.cwd(), 'src/index.ts');
const tsxEntry = path.resolve(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');

function runCli(args: string[], cwd: string): string {
  return execFileSync(process.execPath, [tsxEntry, cliEntry, ...args], { cwd, encoding: 'utf8' });
}

function createRepo(name: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
  execSync('git init', { cwd: dir });
  execSync('git config user.email "test@test.com"', { cwd: dir });
  execSync('git config user.name "Test"', { cwd: dir });
  return dir;
}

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

  it('converts unstaged tracked files and stages them for commit', () => {
    const repoDir = createRepo('lecvt-tracked');

    try {
      execSync('git config core.autocrlf false', { cwd: repoDir });
      fs.writeFileSync(path.join(repoDir, 'tracked.txt'), 'line1\nline2\n');
      execSync('git add tracked.txt', { cwd: repoDir });
      execSync('git commit -m "initial"', { cwd: repoDir });

      fs.writeFileSync(path.join(repoDir, 'tracked.txt'), 'line1 updated\r\nline2\r\n');

      const output = runCli(['--to', 'lf', '--write', '--base', 'HEAD'], repoDir);
      const status = execSync('git status --short', { cwd: repoDir, encoding: 'utf8' });
      const content = fs.readFileSync(path.join(repoDir, 'tracked.txt'), 'utf8');

      expect(output).toContain('1 file converted.');
      expect(status).toContain('M  tracked.txt');
      expect(content).toBe('line1 updated\nline2\n');
    } finally {
      fs.rmSync(repoDir, { recursive: true, force: true });
    }
  });

  it('converts untracked files and stages them for commit', () => {
    const repoDir = createRepo('lecvt-untracked');

    try {
      execSync('git config core.autocrlf false', { cwd: repoDir });
      fs.writeFileSync(path.join(repoDir, 'base.txt'), 'base\n');
      execSync('git add base.txt', { cwd: repoDir });
      execSync('git commit -m "initial"', { cwd: repoDir });
      fs.writeFileSync(path.join(repoDir, 'new.txt'), 'line1\r\nline2\r\n');

      const output = runCli(['--to', 'lf', '--write', '--base', 'HEAD'], repoDir);
      const status = execSync('git status --short', { cwd: repoDir, encoding: 'utf8' });
      const content = fs.readFileSync(path.join(repoDir, 'new.txt'), 'utf8');

      expect(output).toContain('1 file converted.');
      expect(status).toContain('A  new.txt');
      expect(content).toBe('line1\nline2\n');
    } finally {
      fs.rmSync(repoDir, { recursive: true, force: true });
    }
  });

  it('fails when git normalization prevents a committable CRLF-only change', () => {
    const repoDir = createRepo('lecvt-normalized');

    try {
      execSync('git config core.autocrlf true', { cwd: repoDir });
      fs.writeFileSync(path.join(repoDir, 'tracked.txt'), 'line1\nline2\n');
      execSync('git add tracked.txt', { cwd: repoDir });
      execSync('git commit -m "initial"', { cwd: repoDir });
      fs.writeFileSync(path.join(repoDir, 'tracked.txt'), 'line1 changed\nline2\n');
      execSync('git add tracked.txt', { cwd: repoDir });
      execSync('git commit -m "content change"', { cwd: repoDir });

      let error: { status?: number; stdout?: string } | undefined;
      try {
        runCli(['--to', 'crlf', '--write', '--base', 'HEAD~1'], repoDir);
      } catch (err) {
        error = err as { status?: number; stdout?: string };
      }

      expect(error).toBeDefined();
      expect(error?.status).toBe(1);
      expect(error?.stdout).toContain('Git EOL normalization prevented a committable change');
      const status = execSync('git status --short', { cwd: repoDir, encoding: 'utf8' });
      expect(status.trim()).toBe('');
    } finally {
      fs.rmSync(repoDir, { recursive: true, force: true });
    }
  });
});

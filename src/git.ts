import { simpleGit } from 'simple-git';
import * as path from 'path';

function parsePaths(output: string, cwd: string): string[] {
  return output
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => path.resolve(cwd, f));
}

export async function resolveBaseBranch(cwd: string): Promise<string> {
  const git = simpleGit(cwd);

  // Verify this is a git repo
  const isRepo = await git.checkIsRepo().catch(() => false);
  if (!isRepo) {
    throw new Error('Not a git repository. Run this command from within a git project.');
  }

  const branches = await git.branchLocal();

  if (branches.all.includes('main')) return 'main';
  if (branches.all.includes('master')) return 'master';

  // Try to read remote HEAD
  try {
    const remoteInfo = await git.remote(['show', 'origin']);
    if (remoteInfo) {
      const match = remoteInfo.match(/HEAD branch:\s+(\S+)/);
      if (match) return match[1];
    }
  } catch {
    // no remote or no network — fall through
  }

  throw new Error(
    'Could not detect default branch. Use --base <branch> to specify one.'
  );
}

export async function getChangedFiles(base: string, cwd: string): Promise<string[]> {
  const git = simpleGit(cwd);

  let committedOutput: string;
  try {
    committedOutput = await git.diff([`${base}...HEAD`, '--name-only']);
  } catch {
    // base...HEAD may fail if there are no commits yet; try HEAD alone
    committedOutput = await git.diff(['--name-only', 'HEAD']);
  }

  const unstagedOutput = await git.diff(['--name-only']);
  const stagedOutput = await git.diff(['--cached', '--name-only']);
  const untrackedOutput = await git.raw(['ls-files', '--others', '--exclude-standard']);

  const files = [
    ...parsePaths(committedOutput, cwd),
    ...parsePaths(unstagedOutput, cwd),
    ...parsePaths(stagedOutput, cwd),
    ...parsePaths(untrackedOutput, cwd),
  ];

  return Array.from(new Set(files));
}

export async function stageFile(file: string, cwd: string): Promise<void> {
  const git = simpleGit(cwd);
  const relPath = path.relative(cwd, file);
  await git.add(['--', relPath]);
}

export async function hasTrackedChange(file: string, cwd: string): Promise<boolean> {
  const git = simpleGit(cwd);
  const relPath = path.relative(cwd, file);
  const output = await git.raw(['status', '--short', '--', relPath]);
  return output.trim().length > 0;
}

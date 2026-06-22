import { simpleGit } from 'simple-git';
import * as path from 'path';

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

  let diffOutput: string;
  try {
    diffOutput = await git.diff([`${base}...HEAD`, '--name-only']);
  } catch {
    // base...HEAD may fail if there are no commits yet; try HEAD alone
    diffOutput = await git.diff(['--name-only', 'HEAD']);
  }

  const files = diffOutput
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => path.resolve(cwd, f));

  return files;
}

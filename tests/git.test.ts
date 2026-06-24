import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as path from 'path';

const mockGitInstance = {
  checkIsRepo: vi.fn(),
  branchLocal: vi.fn(),
  remote: vi.fn(),
  diff: vi.fn(),
  raw: vi.fn(),
  add: vi.fn(),
};

vi.mock('simple-git', () => ({
  simpleGit: vi.fn(() => mockGitInstance),
}));

import { resolveBaseBranch, getChangedFiles, hasTrackedChange, stageFile } from '../src/git';

beforeEach(() => {
  vi.clearAllMocks();
  mockGitInstance.checkIsRepo.mockResolvedValue(true);
});

describe('resolveBaseBranch', () => {
  it('returns main when main branch exists', async () => {
    mockGitInstance.branchLocal.mockResolvedValue({ all: ['main', 'feature'] });
    expect(await resolveBaseBranch('/fake/cwd')).toBe('main');
  });

  it('falls back to master when main is absent', async () => {
    mockGitInstance.branchLocal.mockResolvedValue({ all: ['master', 'feature'] });
    expect(await resolveBaseBranch('/fake/cwd')).toBe('master');
  });

  it('reads remote HEAD when neither main nor master exist', async () => {
    mockGitInstance.branchLocal.mockResolvedValue({ all: ['develop'] });
    mockGitInstance.remote.mockResolvedValue(
      'HEAD branch: develop\nRemote branch:\n  develop tracked'
    );
    expect(await resolveBaseBranch('/fake/cwd')).toBe('develop');
  });

  it('throws when no branch can be resolved', async () => {
    mockGitInstance.branchLocal.mockResolvedValue({ all: ['feature'] });
    mockGitInstance.remote.mockRejectedValue(new Error('no remote'));
    await expect(resolveBaseBranch('/fake/cwd')).rejects.toThrow(
      'Could not detect default branch'
    );
  });

  it('throws when not in a git repo', async () => {
    mockGitInstance.checkIsRepo.mockResolvedValue(false);
    await expect(resolveBaseBranch('/fake/cwd')).rejects.toThrow('Not a git repository');
  });
});

describe('getChangedFiles', () => {
  beforeEach(() => {
    mockGitInstance.raw.mockResolvedValue('');
  });

  it('returns resolved absolute paths from diff output', async () => {
    mockGitInstance.diff
      .mockResolvedValueOnce('src/app.ts\nREADME.md\n')
      .mockResolvedValueOnce('')
      .mockResolvedValueOnce('');
    const files = await getChangedFiles('main', '/project');
    expect(files).toEqual([
      path.resolve('/project', 'src/app.ts'),
      path.resolve('/project', 'README.md'),
    ]);
  });

  it('filters empty lines from diff output', async () => {
    mockGitInstance.diff
      .mockResolvedValueOnce('\nsrc/app.ts\n\n')
      .mockResolvedValueOnce('')
      .mockResolvedValueOnce('');
    const files = await getChangedFiles('main', '/project');
    expect(files).toHaveLength(1);
  });

  it('returns empty array when no files changed', async () => {
    mockGitInstance.diff.mockResolvedValue('');
    const files = await getChangedFiles('main', '/project');
    expect(files).toEqual([]);
  });

  it('includes committed, unstaged, staged, and untracked files', async () => {
    mockGitInstance.diff
      .mockResolvedValueOnce('committed.ts\n')
      .mockResolvedValueOnce('unstaged.ts\n')
      .mockResolvedValueOnce('staged.ts\n');
    mockGitInstance.raw.mockResolvedValue('new.txt\n');

    const files = await getChangedFiles('main', '/project');

    expect(files).toEqual([
      path.resolve('/project', 'committed.ts'),
      path.resolve('/project', 'unstaged.ts'),
      path.resolve('/project', 'staged.ts'),
      path.resolve('/project', 'new.txt'),
    ]);
    expect(mockGitInstance.raw).toHaveBeenCalledWith(['ls-files', '--others', '--exclude-standard']);
  });

  it('deduplicates overlapping paths across git sources', async () => {
    mockGitInstance.diff
      .mockResolvedValueOnce('src/app.ts\nshared.ts\n')
      .mockResolvedValueOnce('shared.ts\n')
      .mockResolvedValueOnce('src/app.ts\n');
    mockGitInstance.raw.mockResolvedValue('shared.ts\nuntracked.ts\n');

    const files = await getChangedFiles('main', '/project');

    expect(files).toEqual([
      path.resolve('/project', 'src/app.ts'),
      path.resolve('/project', 'shared.ts'),
      path.resolve('/project', 'untracked.ts'),
    ]);
  });
});

describe('stageFile', () => {
  it('stages the relative path for git add', async () => {
    mockGitInstance.add.mockResolvedValue(undefined);

    await stageFile(path.resolve('/project', 'src/app.ts'), '/project');

    expect(mockGitInstance.add).toHaveBeenCalledWith(['--', path.join('src', 'app.ts')]);
  });
});

describe('hasTrackedChange', () => {
  it('returns true when git status reports a change', async () => {
    mockGitInstance.raw.mockResolvedValue('M  src/app.ts\n');

    await expect(hasTrackedChange(path.resolve('/project', 'src/app.ts'), '/project')).resolves.toBe(
      true
    );
    expect(mockGitInstance.raw).toHaveBeenCalledWith([
      'status',
      '--short',
      '--',
      path.join('src', 'app.ts'),
    ]);
  });

  it('returns false when git status is empty', async () => {
    mockGitInstance.raw.mockResolvedValue('\n');

    await expect(hasTrackedChange(path.resolve('/project', 'src/app.ts'), '/project')).resolves.toBe(
      false
    );
  });
});

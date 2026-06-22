import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as path from 'path';

const mockGitInstance = {
  checkIsRepo: vi.fn(),
  branchLocal: vi.fn(),
  remote: vi.fn(),
  diff: vi.fn(),
};

vi.mock('simple-git', () => ({
  simpleGit: vi.fn(() => mockGitInstance),
}));

import { resolveBaseBranch, getChangedFiles } from '../src/git';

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
  it('returns resolved absolute paths from diff output', async () => {
    mockGitInstance.diff.mockResolvedValue('src/app.ts\nREADME.md\n');
    const files = await getChangedFiles('main', '/project');
    expect(files).toEqual([
      path.resolve('/project', 'src/app.ts'),
      path.resolve('/project', 'README.md'),
    ]);
  });

  it('filters empty lines from diff output', async () => {
    mockGitInstance.diff.mockResolvedValue('\nsrc/app.ts\n\n');
    const files = await getChangedFiles('main', '/project');
    expect(files).toHaveLength(1);
  });

  it('returns empty array when no files changed', async () => {
    mockGitInstance.diff.mockResolvedValue('');
    const files = await getChangedFiles('main', '/project');
    expect(files).toEqual([]);
  });
});

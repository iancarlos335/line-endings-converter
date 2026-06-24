# lecvt — Line Endings Converter

A CLI tool that converts line endings (LF ↔ CRLF) on files changed in the current branch or working tree. Only touches files you actually modified, leaving everything else untouched.

## Installation

```sh
npm install -g .
```

Or link locally for development:

```sh
npm install
npm run build
npm link
```

## Usage

```sh
lecvt --to <lf|crlf> [--write] [--base <branch>]
```

**Dry-run by default** — always preview before committing.

### Examples

```sh
# Preview which changed files would be converted to LF
lecvt --to lf

# Actually convert changed files to CRLF and stage successful results
lecvt --to crlf --write

# Use a specific branch as the committed-change base
lecvt --to lf --base develop --write
```

### Options

| Flag | Description |
|------|-------------|
| `--to <lf\|crlf>` | **Required.** Target line ending. |
| `--write` | Apply changes. Without this flag, runs as a dry-run preview. |
| `--base <branch>` | Base branch to diff against. Auto-detected if omitted (`main` → `master` → `origin/HEAD`). |

## How it works

1. Detects the default base branch (or uses `--base`).
2. Collects candidate files from committed branch changes, staged changes, unstaged changes, and untracked files.
3. For each file: skips binaries (null-byte heuristic on first 8 KB), checks current line endings, converts if needed.
4. In `--write` mode, stages successful conversions and reports an error if Git normalization prevents a committable diff.
5. Prints a per-file summary and a total count.

## AI Agent Skill

A skill file for Claude Code, Codex, and Gemini/agentskills is included under `skill/`. It teaches agents when and how to invoke `lecvt` (PR diff cleanup, line ending normalization).

**Install on POSIX (macOS, Linux, Git Bash):**
```sh
sh scripts/install.sh
```

**Install on Windows (PowerShell):**
```powershell
pwsh scripts/install.ps1
```

Both scripts copy `skill/SKILL.md` to:
- `~/.claude/skills/lecvt/` (Claude Code)
- `~/.codex/skills/lecvt/` (Codex)
- `~/.agents/skills/lecvt/` (Gemini / agentskills)
- `~/.gemini/skills/lecvt/` (Antigravity / agy)

## Development

```sh
npm run build      # compile TypeScript → dist/
npm test           # run tests (vitest)
npm run test:watch # watch mode
```

Source layout:

```
src/
  index.ts        # entry point, orchestration, output formatting
  cli.ts          # argument parsing (commander)
  git.ts          # branch detection, git diff
  lineEndings.ts  # binary detection, line ending detection/conversion
tests/
  lineEndings.test.ts
  git.test.ts
  integration.test.ts
```

## License

MIT

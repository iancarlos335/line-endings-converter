---
name: lecvt
description: Use when line endings on git-changed files need normalizing — CRLF/LF inconsistencies causing PR diff noise, files needing Windows ↔ Unix compatibility, or user asks about lecvt directly. Not for pre-commit hooks.
---

# lecvt — Line Endings Converter

Converts LF ↔ CRLF only on files changed in the current branch or working tree. Dry-run by default — preview first, write explicitly.

## Flags

| Flag | Required | Description |
|------|----------|-------------|
| `--to lf\|crlf` | Yes | Target format (case-insensitive) |
| `--write` | No | Apply changes (omit to preview only) |
| `--base <branch>` | No | Base branch (auto-detects: main → master → origin/HEAD) |

## Common Patterns

**Preview before a PR (safe, no writes):**
```sh
lecvt --to lf
```

**Normalize to LF before opening a PR:**
```sh
lecvt --to lf --write
```

**Normalize against a non-default base branch:**
```sh
lecvt --to lf --base develop --write
```

## Key Behaviors

- Dry-run by default — always preview before applying
- Skips binary files automatically
- In `--write` mode, stages successful conversions automatically
- If Git EOL normalization erases the diff, reports an error instead of inventing whitespace changes
- Only converts files with wrong line endings; already-correct files are untouched
- Per-file output: ✓ correct, ~ converted, ⊘ skipped binary, ✗ error

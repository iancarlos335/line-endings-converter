#!/usr/bin/env node
import * as fs from 'fs';
import * as path from 'path';
import { parseArgs } from './cli';
import { resolveBaseBranch, getChangedFiles, hasTrackedChange, stageFile } from './git';
import { isBinary, detectLineEnding, convertLineEnding, LineEnding } from './lineEndings';

const DIVIDER = '─'.repeat(50);

type FileStatus =
  | { kind: 'binary' }
  | { kind: 'already-correct' }
  | { kind: 'converted'; from: LineEnding }
  | { kind: 'error'; message: string };

interface FileResult {
  relPath: string;
  status: FileStatus;
}

function formatRow(result: FileResult): string {
  const { relPath, status } = result;
  const col1 = relPath.padEnd(40);
  switch (status.kind) {
    case 'binary':
      return `  ⊘ ${col1} skipped (binary)`;
    case 'already-correct':
      return `  ✓ ${col1} already correct`;
    case 'converted':
      return `  ~ ${col1} ${status.from} → converted`;
    case 'error':
      return `  ✗ ${col1} error: ${status.message}`;
  }
}

function printSummary(results: FileResult[], to: string, base: string, write: boolean): void {
  const mode = write
    ? `Converting line endings to ${to} (base: ${base})`
    : `Dry run — converting to ${to} (base: ${base})`;

  console.log(mode);
  console.log(DIVIDER);

  for (const r of results) {
    console.log(formatRow(r));
  }

  console.log(DIVIDER);

  const converted = results.filter((r) => r.status.kind === 'converted').length;
  const alreadyCorrect = results.filter((r) => r.status.kind === 'already-correct').length;
  const binary = results.filter((r) => r.status.kind === 'binary').length;
  const errors = results.filter((r) => r.status.kind === 'error').length;

  if (write) {
    const parts = [];
    if (converted > 0) parts.push(`${converted} file${converted !== 1 ? 's' : ''} converted`);
    if (alreadyCorrect > 0) parts.push(`${alreadyCorrect} already correct`);
    if (binary > 0) parts.push(`${binary} skipped (binary)`);
    if (errors > 0) parts.push(`${errors} error${errors !== 1 ? 's' : ''}`);
    console.log(parts.join(', ') + '.');
  } else {
    if (converted === 0) {
      console.log('No files need conversion.');
    } else {
      console.log(
        `${converted} file${converted !== 1 ? 's' : ''} would be converted. Run with --write to apply.`
      );
    }
  }
}

async function run(): Promise<void> {
  const options = parseArgs(process.argv);
  const cwd = process.cwd();

  let base: string;
  try {
    base = options.base ?? (await resolveBaseBranch(cwd));
  } catch (err) {
    console.error((err as Error).message);
    return process.exit(1);
  }

  let files: string[];
  try {
    files = await getChangedFiles(base, cwd);
  } catch (err) {
    console.error(`Git error: ${(err as Error).message}`);
    return process.exit(1);
  }

  if (files.length === 0) {
    console.log(`No changed files detected against ${base}.`);
    return process.exit(0);
  }

  const results: FileResult[] = [];
  let hasError = false;

  for (const absPath of files) {
    const relPath = path.relative(cwd, absPath);

    let buffer: Buffer;
    try {
      buffer = fs.readFileSync(absPath);
    } catch (err) {
      results.push({ relPath, status: { kind: 'error', message: (err as Error).message } });
      hasError = true;
      continue;
    }

    if (isBinary(buffer)) {
      results.push({ relPath, status: { kind: 'binary' } });
      continue;
    }

    const content = buffer.toString('utf8');
    const current = detectLineEnding(content);

    const alreadyCorrect =
      (options.to === 'lf' && current === 'lf') ||
      (options.to === 'crlf' && current === 'crlf');

    if (alreadyCorrect) {
      results.push({ relPath, status: { kind: 'already-correct' } });
      continue;
    }

    if (options.write) {
      try {
        const converted = convertLineEnding(content, options.to);
        fs.writeFileSync(absPath, converted, 'utf8');
        await stageFile(absPath, cwd);
        const committable = await hasTrackedChange(absPath, cwd);
        if (!committable) {
          results.push({
            relPath,
            status: {
              kind: 'error',
              message:
                'Git EOL normalization prevented a committable change. Check .gitattributes or core.autocrlf.',
            },
          });
          hasError = true;
          continue;
        }
      } catch (err) {
        results.push({ relPath, status: { kind: 'error', message: (err as Error).message } });
        hasError = true;
        continue;
      }
    }

    results.push({ relPath, status: { kind: 'converted', from: current } });
  }

  printSummary(results, options.to, base, options.write);
  process.exit(hasError ? 1 : 0);
}

run();

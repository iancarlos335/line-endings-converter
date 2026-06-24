import { Command } from 'commander';

export interface Options {
  to: 'lf' | 'crlf';
  write: boolean;
  base?: string;
}

export function parseArgs(argv: string[]): Options {
  const program = new Command();

  program
    .name('lecvt')
    .description('Convert line endings on files changed in the current branch or working tree')
    .requiredOption('--to <ending>', 'target line ending: lf or crlf')
    .option('--write', 'apply changes (default: dry-run preview)', false)
    .option('--base <branch>', 'base branch to diff against (default: auto-detect)')
    .addHelpText(
      'after',
      `
Examples:
  lecvt --to lf                  Dry-run: show which files would be converted to LF
  lecvt --to crlf --write        Convert changed files to CRLF and stage successful results
  lecvt --to lf --base develop   Use 'develop' as the branch diff base and convert to LF`
    );

  program.parse(argv);

  const opts = program.opts<{ to: string; write: boolean; base?: string }>();

  const normalized = opts.to.toLowerCase();
  if (normalized !== 'lf' && normalized !== 'crlf') {
    console.error(`Error: --to must be "lf" or "crlf", got "${opts.to}"`);
    process.exit(1);
  }

  return {
    to: normalized as 'lf' | 'crlf',
    write: opts.write,
    base: opts.base,
  };
}

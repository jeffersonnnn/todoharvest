/**
 * Minimal, dependency-free argument parser for the todoharvest CLI.
 *
 * Supports both `--flag value` and `--flag=value` forms, plus a handful
 * of short aliases. Unknown flags produce a descriptive error rather than
 * being silently ignored, which keeps CI invocations honest.
 */

export type OutputFormat = 'markdown' | 'json' | 'table';

export interface CliOptions {
  root: string;
  format: OutputFormat;
  output?: string;
  tags?: string[];
  staleDays?: number;
  maxCount?: number;
  failOnStale: boolean;
  noBlame: boolean;
  configPath?: string;
  help: boolean;
  version: boolean;
}

export class ArgumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ArgumentError';
  }
}

const FORMATS: readonly OutputFormat[] = ['markdown', 'json', 'table'];

const ALIASES: Record<string, string> = {
  '-f': '--format',
  '-o': '--output',
  '-t': '--tags',
  '-c': '--config',
  '-h': '--help',
  '-v': '--version',
};

const VALUE_FLAGS = new Set([
  '--format',
  '--output',
  '--tags',
  '--stale-days',
  '--max-count',
  '--config',
]);

const BOOLEAN_FLAGS = new Set(['--fail-on-stale', '--no-blame', '--help', '--version']);

function parseNonNegativeInt(flag: string, raw: string): number {
  if (!/^\d+$/.test(raw)) {
    throw new ArgumentError(`${flag} expects a non-negative integer, got "${raw}"`);
  }
  return Number.parseInt(raw, 10);
}

function parseFormat(raw: string): OutputFormat {
  const normalized = raw.toLowerCase();
  if (normalized === 'md') return 'markdown';
  if ((FORMATS as readonly string[]).includes(normalized)) {
    return normalized as OutputFormat;
  }
  throw new ArgumentError(`--format must be one of ${FORMATS.join(', ')}, got "${raw}"`);
}

function parseTags(raw: string): string[] {
  const tags = raw
    .split(',')
    .map((t) => t.trim().toUpperCase())
    .filter((t) => t.length > 0);
  if (tags.length === 0) {
    throw new ArgumentError('--tags requires at least one tag');
  }
  return Array.from(new Set(tags));
}

export function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = {
    root: process.cwd(),
    format: 'table',
    failOnStale: false,
    noBlame: false,
    help: false,
    version: false,
  };

  let rootSet = false;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];

    if (!token.startsWith('-') || token === '-') {
      if (rootSet) {
        throw new ArgumentError(`Unexpected positional argument "${token}"`);
      }
      options.root = token;
      rootSet = true;
      continue;
    }

    let flag = token;
    let inlineValue: string | undefined;
    const eq = token.indexOf('=');
    if (token.startsWith('--') && eq !== -1) {
      flag = token.slice(0, eq);
      inlineValue = token.slice(eq + 1);
    }
    flag = ALIASES[flag] ?? flag;

    if (BOOLEAN_FLAGS.has(flag)) {
      if (inlineValue !== undefined) {
        throw new ArgumentError(`${flag} does not take a value`);
      }
      switch (flag) {
        case '--fail-on-stale':
          options.failOnStale = true;
          break;
        case '--no-blame':
          options.noBlame = true;
          break;
        case '--help':
          options.help = true;
          break;
        case '--version':
          options.version = true;
          break;
      }
      continue;
    }

    if (!VALUE_FLAGS.has(flag)) {
      throw new ArgumentError(`Unknown option "${token}"`);
    }

    let value = inlineValue;
    if (value === undefined) {
      const next = argv[i + 1];
      if (next === undefined || (next.startsWith('-') && next !== '-')) {
        throw new ArgumentError(`${flag} requires a value`);
      }
      value = next;
      i++;
    }

    switch (flag) {
      case '--format':
        options.format = parseFormat(value);
        break;
      case '--output':
        options.output = value;
        break;
      case '--tags':
        options.tags = parseTags(value);
        break;
      case '--stale-days':
        options.staleDays = parseNonNegativeInt(flag, value);
        break;
      case '--max-count':
        options.maxCount = parseNonNegativeInt(flag, value);
        break;
      case '--config':
        options.configPath = value;
        break;
    }
  }

  return options;
}

export const HELP_TEXT = `Usage: todoharvest [root] [options]

Scan a codebase for TODO/FIXME comments and export a prioritized checklist.

Options:
  -f, --format <fmt>     Output format: markdown | json | table (default: table)
  -o, --output <file>    Write output to a file instead of stdout
  -t, --tags <list>      Comma-separated tags to match (e.g. TODO,FIXME)
      --stale-days <n>   Age in days after which an item is considered stale
      --max-count <n>    Exit non-zero if more than <n> items are found
      --fail-on-stale    Exit non-zero if any stale items are found
      --no-blame         Skip git blame enrichment (faster)
  -c, --config <path>    Path to a .todoharvestrc.json file
  -h, --help             Show this help message
  -v, --version          Print the version
`;

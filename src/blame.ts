import * as path from 'node:path';
import type { BlameInfo, TodoItem } from './types';
import { getRepoRoot, runGit, UNCOMMITTED_SHA } from './git';

export interface BlameOptions {
  /** Working directory used to locate the git repository. */
  cwd: string;
  /** Items older than this many days are flagged as stale. */
  staleDays: number;
  /** Maximum number of concurrent `git blame` processes. */
  concurrency?: number;
  /** Injected clock, mainly for tests. */
  now?: Date;
}

type LineBlame = Map<number, BlameInfo>;

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_CONCURRENCY = 8;

const fileCache = new Map<string, Promise<LineBlame>>();

/**
 * Parse `git blame --line-porcelain` output into a map keyed by the
 * final (current) line number of each line.
 */
export function parsePorcelain(output: string): LineBlame {
  const result: LineBlame = new Map();
  const lines = output.split('\n');

  let commit = '';
  let finalLine = 0;
  let author = '';
  let email = '';
  let time = 0;

  for (const line of lines) {
    if (line.startsWith('\t')) {
      // Content line terminates the header block for this source line.
      if (finalLine > 0) {
        result.set(finalLine, {
          author,
          email,
          commit,
          date: new Date(time * 1000),
        });
      }
      finalLine = 0;
      continue;
    }

    const header = /^([0-9a-f]{40}) \d+ (\d+)/.exec(line);
    if (header) {
      commit = header[1];
      finalLine = Number(header[2]);
      author = '';
      email = '';
      time = 0;
      continue;
    }

    const space = line.indexOf(' ');
    if (space === -1) continue;
    const key = line.slice(0, space);
    const value = line.slice(space + 1);

    switch (key) {
      case 'author':
        author = value;
        break;
      case 'author-mail':
        email = value.replace(/^<|>$/g, '');
        break;
      case 'author-time':
        time = Number(value) || 0;
        break;
      default:
        break;
    }
  }

  return result;
}

async function blameFileUncached(absFile: string, root: string): Promise<LineBlame> {
  const relative = path.relative(root, absFile);
  const result = await runGit(['blame', '--line-porcelain', '--', relative], root);
  if (result.code !== 0) {
    // Untracked or unreadable file: no blame info available.
    return new Map();
  }
  return parsePorcelain(result.stdout);
}

function blameFile(absFile: string, root: string): Promise<LineBlame> {
  let pending = fileCache.get(absFile);
  if (!pending) {
    pending = blameFileUncached(absFile, root);
    fileCache.set(absFile, pending);
  }
  return pending;
}

export function clearBlameCache(): void {
  fileCache.clear();
}

async function mapWithConcurrency<T, R>(
  inputs: T[],
  limit: number,
  fn: (input: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(inputs.length);
  let next = 0;

  async function worker(): Promise<void> {
    while (next < inputs.length) {
      const index = next++;
      results[index] = await fn(inputs[index]);
    }
  }

  const workers = Array.from({ length: Math.max(1, Math.min(limit, inputs.length)) }, worker);
  await Promise.all(workers);
  return results;
}

export function isUncommitted(info: BlameInfo): boolean {
  return UNCOMMITTED_SHA.test(info.commit);
}

export function isStale(info: BlameInfo, staleDays: number, now: Date): boolean {
  if (staleDays <= 0 || isUncommitted(info)) return false;
  return now.getTime() - info.date.getTime() > staleDays * DAY_MS;
}

/**
 * Attach blame info and stale flags to every item. Each file is blamed
 * exactly once regardless of how many TODOs it contains.
 */
export async function enrichWithBlame(items: TodoItem[], options: BlameOptions): Promise<TodoItem[]> {
  const root = await getRepoRoot(options.cwd);
  if (!root) {
    return items.map((item) => ({ ...item, stale: false }));
  }

  const now = options.now ?? new Date();
  const files = Array.from(new Set(items.map((item) => path.resolve(options.cwd, item.file))));

  const blames = await mapWithConcurrency(
    files,
    options.concurrency ?? DEFAULT_CONCURRENCY,
    (file) => blameFile(file, root),
  );
  const byFile = new Map<string, LineBlame>();
  files.forEach((file, i) => byFile.set(file, blames[i]));

  return items.map((item) => {
    const lineBlame = byFile.get(path.resolve(options.cwd, item.file));
    const blame = lineBlame?.get(item.line);
    if (!blame) {
      return { ...item, stale: false };
    }
    return {
      ...item,
      blame,
      stale: isStale(blame, options.staleDays, now),
    };
  });
}

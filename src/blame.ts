import * as path from 'node:path';
import { runGit } from './git';
import type { BlameInfo, TodoItem } from './types';

const UNCOMMITTED_SHA = /^0{40}$/;
const DEFAULT_CONCURRENCY = 8;

export interface BlameOptions {
  /** Repository root used as cwd for git. */
  cwd: string;
  /** Maximum number of concurrent `git blame` processes. */
  concurrency?: number;
}

/**
 * Parse `git blame --line-porcelain` output into a map keyed by final line number.
 * With --line-porcelain every line carries a full header, so no commit cache is needed.
 */
export function parsePorcelain(output: string): Map<number, BlameInfo> {
  const result = new Map<number, BlameInfo>();
  const lines = output.split('\n');

  let commit = '';
  let finalLine = 0;
  let author = '';
  let authorTime = 0;

  for (const line of lines) {
    if (line.startsWith('\t')) {
      const uncommitted = UNCOMMITTED_SHA.test(commit);
      result.set(finalLine, {
        commit: uncommitted ? null : commit,
        author: uncommitted ? null : author,
        date: uncommitted ? null : new Date(authorTime * 1000),
      });
      continue;
    }

    const header = /^([0-9a-f]{40}) \d+ (\d+)/.exec(line);
    if (header) {
      commit = header[1];
      finalLine = Number(header[2]);
      author = '';
      authorTime = 0;
      continue;
    }

    if (line.startsWith('author ')) {
      author = line.slice('author '.length);
    } else if (line.startsWith('author-time ')) {
      authorTime = Number(line.slice('author-time '.length)) || 0;
    }
  }

  return result;
}

/** Blame an entire file once and return per-line info. */
export async function blameFile(
  file: string,
  cwd: string,
): Promise<Map<number, BlameInfo>> {
  const rel = path.isAbsolute(file) ? path.relative(cwd, file) : file;
  try {
    const out = await runGit(['blame', '--line-porcelain', '--', rel], cwd);
    return parsePorcelain(out);
  } catch {
    // Untracked or binary files simply get no blame data.
    return new Map();
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Attach blame info to every item. Items are grouped by file so each file is
 * blamed exactly once instead of spawning one git process per TODO.
 */
export async function enrichWithBlame(
  items: TodoItem[],
  options: BlameOptions,
): Promise<TodoItem[]> {
  const byFile = new Map<string, TodoItem[]>();
  for (const item of items) {
    const bucket = byFile.get(item.file);
    if (bucket) bucket.push(item);
    else byFile.set(item.file, [item]);
  }

  const files = [...byFile.keys()];
  const blames = await mapWithConcurrency(
    files,
    Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY),
    (file) => blameFile(file, options.cwd),
  );

  const lookup = new Map<string, Map<number, BlameInfo>>();
  files.forEach((file, i) => lookup.set(file, blames[i]));

  return items.map((item) => ({
    ...item,
    blame: lookup.get(item.file)?.get(item.line) ?? null,
  }));
}

/** True when the blamed date is older than the given number of days. */
export function isStale(
  blame: BlameInfo | null | undefined,
  thresholdDays: number,
  now: Date = new Date(),
): boolean {
  if (!blame?.date || thresholdDays <= 0) return false;
  const ageMs = now.getTime() - blame.date.getTime();
  return ageMs > thresholdDays * 24 * 60 * 60 * 1000;
}

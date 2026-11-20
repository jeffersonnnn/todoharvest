import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { createMatcher, type Matcher } from './matcher';
import type { RawTodo } from './types';

export interface ScanOptions {
  /** Repository root; file paths are resolved relative to it. */
  root: string;
  /** Tags to search for, e.g. ["TODO", "FIXME"]. */
  tags: readonly string[];
  /** Skip files larger than this many bytes. Defaults to 1 MiB. */
  maxFileSize?: number;
  /** Number of files read in parallel. Defaults to 16. */
  concurrency?: number;
  caseSensitive?: boolean;
}

const DEFAULT_MAX_FILE_SIZE = 1024 * 1024;
const DEFAULT_CONCURRENCY = 16;

function looksBinary(buffer: Buffer): boolean {
  const sample = buffer.subarray(0, Math.min(buffer.length, 8000));
  return sample.includes(0);
}

/**
 * Scan already-loaded file content. Pure and synchronous so it can be
 * unit-tested without touching the filesystem.
 */
export function scanContent(file: string, content: string, matcher: Matcher): RawTodo[] {
  const results: RawTodo[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const match = matcher.match(lines[i]);
    if (!match) continue;
    results.push({
      file,
      line: i + 1,
      column: match.column,
      tag: match.tag,
      owner: match.owner,
      text: match.text,
    });
  }

  return results;
}

async function scanFile(
  root: string,
  relativePath: string,
  matcher: Matcher,
  maxFileSize: number,
): Promise<RawTodo[]> {
  const absolute = path.resolve(root, relativePath);

  try {
    const info = await stat(absolute);
    if (!info.isFile() || info.size > maxFileSize) return [];

    const buffer = await readFile(absolute);
    if (looksBinary(buffer)) return [];

    return scanContent(relativePath.split(path.sep).join('/'), buffer.toString('utf8'), matcher);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'EACCES' || code === 'EISDIR') return [];
    throw error;
  }
}

/**
 * Scan a list of files (already filtered for .gitignore by the caller).
 * The matcher is compiled once and shared across every file.
 */
export async function scanFiles(files: readonly string[], options: ScanOptions): Promise<RawTodo[]> {
  const matcher = createMatcher(options.tags, { caseSensitive: options.caseSensitive });
  const maxFileSize = options.maxFileSize ?? DEFAULT_MAX_FILE_SIZE;
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY);

  const perFile: RawTodo[][] = new Array(files.length);
  let next = 0;

  async function worker(): Promise<void> {
    while (next < files.length) {
      const index = next++;
      perFile[index] = await scanFile(options.root, files[index], matcher, maxFileSize);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));

  // Preserve input order for deterministic output.
  return perFile.flat();
}

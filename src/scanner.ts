import { promises as fs } from 'node:fs';
import path from 'node:path';
import ignore, { Ignore } from 'ignore';
import type { RawTodo, ScanOptions } from './types';
import { createTagMatcher, TagMatcher } from './matcher';

const ALWAYS_IGNORED = ['.git', 'node_modules'];
const DEFAULT_MAX_FILE_SIZE = 1024 * 1024; // 1 MiB
const BINARY_SNIFF_BYTES = 8000;

async function readGitignore(root: string): Promise<string> {
  try {
    return await fs.readFile(path.join(root, '.gitignore'), 'utf8');
  } catch {
    return '';
  }
}

async function buildIgnore(root: string, extra: readonly string[] = []): Promise<Ignore> {
  const ig = ignore().add(ALWAYS_IGNORED);
  const gitignore = await readGitignore(root);
  if (gitignore) {
    ig.add(gitignore);
  }
  if (extra.length > 0) {
    ig.add([...extra]);
  }
  return ig;
}

function toPosix(relative: string): string {
  return relative.split(path.sep).join('/');
}

function looksBinary(buffer: Buffer): boolean {
  const limit = Math.min(buffer.length, BINARY_SNIFF_BYTES);
  for (let i = 0; i < limit; i++) {
    if (buffer[i] === 0) {
      return true;
    }
  }
  return false;
}

/**
 * Recursively yields file paths (relative to root, POSIX separators)
 * that are not excluded by .gitignore or user-supplied patterns.
 */
export async function* walkFiles(root: string, ig: Ignore, dir = root): AsyncGenerator<string> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const absolute = path.join(dir, entry.name);
    const relative = toPosix(path.relative(root, absolute));

    if (entry.isDirectory()) {
      if (ig.ignores(`${relative}/`)) continue;
      yield* walkFiles(root, ig, absolute);
    } else if (entry.isFile()) {
      if (ig.ignores(relative)) continue;
      yield relative;
    }
  }
}

/**
 * Extracts tagged comments from already-loaded file content.
 * Exposed separately so it can be tested without touching the filesystem.
 */
export function scanContent(content: string, file: string, matcher: TagMatcher): RawTodo[] {
  const results: RawTodo[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const match = matcher(lines[i]);
    if (!match) continue;

    results.push({
      file,
      line: i + 1,
      column: match.column,
      tag: match.tag,
      text: match.text,
    });
  }

  return results;
}

async function scanFile(
  root: string,
  relative: string,
  matcher: TagMatcher,
  maxFileSize: number
): Promise<RawTodo[]> {
  const absolute = path.join(root, relative);

  try {
    const stat = await fs.stat(absolute);
    if (stat.size === 0 || stat.size > maxFileSize) {
      return [];
    }

    const buffer = await fs.readFile(absolute);
    if (looksBinary(buffer)) {
      return [];
    }

    return scanContent(buffer.toString('utf8'), relative, matcher);
  } catch {
    // Unreadable files (permissions, races with deletion) are skipped silently.
    return [];
  }
}

/**
 * Scans the project rooted at options.root for configured tags.
 * Results are sorted by file path, then line number, for stable output.
 */
export async function scanFiles(options: ScanOptions): Promise<RawTodo[]> {
  const root = path.resolve(options.root);
  const maxFileSize = options.maxFileSize ?? DEFAULT_MAX_FILE_SIZE;
  const matcher = createTagMatcher(options.tags);
  const ig = await buildIgnore(root, options.exclude ?? []);

  const results: RawTodo[] = [];
  for await (const relative of walkFiles(root, ig)) {
    const found = await scanFile(root, relative, matcher, maxFileSize);
    if (found.length > 0) {
      results.push(...found);
    }
  }

  return results.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

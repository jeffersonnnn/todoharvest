import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import * as path from 'node:path';

const execFileAsync = promisify(execFile);

const UNCOMMITTED_SHA = /^0{40}$/;

export interface BlameInfo {
  sha: string;
  author: string;
  authorEmail: string;
  date: Date;
  summary: string;
  committed: boolean;
}

type LineBlameMap = Map<number, BlameInfo>;

/**
 * Parses the output of `git blame --line-porcelain` into a map keyed by
 * the final (current) line number of each line in the file.
 */
export function parseLinePorcelain(output: string): LineBlameMap {
  const result: LineBlameMap = new Map();
  const lines = output.split('\n');

  let current: Partial<BlameInfo> & { finalLine?: number } = {};

  for (const line of lines) {
    if (line.startsWith('\t')) {
      if (current.sha !== undefined && current.finalLine !== undefined) {
        result.set(current.finalLine, {
          sha: current.sha,
          author: current.author ?? 'unknown',
          authorEmail: current.authorEmail ?? '',
          date: current.date ?? new Date(0),
          summary: current.summary ?? '',
          committed: current.committed ?? false,
        });
      }
      current = {};
      continue;
    }

    const header = /^([0-9a-f]{40}) \d+ (\d+)(?: \d+)?$/.exec(line);
    if (header) {
      const sha = header[1];
      current.sha = sha;
      current.finalLine = Number(header[2]);
      current.committed = !UNCOMMITTED_SHA.test(sha);
      continue;
    }

    const spaceIdx = line.indexOf(' ');
    if (spaceIdx === -1) continue;
    const key = line.slice(0, spaceIdx);
    const value = line.slice(spaceIdx + 1);

    switch (key) {
      case 'author':
        current.author = value;
        break;
      case 'author-mail':
        current.authorEmail = value.replace(/^<|>$/g, '');
        break;
      case 'author-time':
        current.date = new Date(Number(value) * 1000);
        break;
      case 'summary':
        current.summary = value;
        break;
      default:
        break;
    }
  }

  return result;
}

/**
 * Runs git blame against files and caches results so that multiple
 * entries within the same file only trigger a single git invocation.
 */
export class BlameResolver {
  private readonly cache = new Map<string, Promise<LineBlameMap | null>>();

  constructor(private readonly repoRoot: string) {}

  async blameLine(filePath: string, line: number): Promise<BlameInfo | null> {
    const map = await this.blameFile(filePath);
    return map?.get(line) ?? null;
  }

  blameFile(filePath: string): Promise<LineBlameMap | null> {
    const absolute = path.resolve(this.repoRoot, filePath);
    let pending = this.cache.get(absolute);
    if (!pending) {
      pending = this.runBlame(absolute);
      this.cache.set(absolute, pending);
    }
    return pending;
  }

  private async runBlame(absolute: string): Promise<LineBlameMap | null> {
    const relative = path.relative(this.repoRoot, absolute);
    try {
      const { stdout } = await execFileAsync(
        'git',
        ['blame', '--line-porcelain', '--', relative],
        { cwd: this.repoRoot, maxBuffer: 64 * 1024 * 1024 },
      );
      return parseLinePorcelain(stdout);
    } catch {
      // File is untracked, outside a repo, or git is unavailable.
      return null;
    }
  }
}

export async function findRepoRoot(cwd: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--show-toplevel'], { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

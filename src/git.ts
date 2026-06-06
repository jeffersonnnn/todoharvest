import { execFile } from 'node:child_process';

export interface GitResult {
  stdout: string;
  stderr: string;
  code: number;
}

const MAX_BUFFER = 64 * 1024 * 1024;

/**
 * Run a git command and resolve with its output. Never rejects: callers
 * inspect `code` to decide how to handle failures.
 */
export function runGit(args: string[], cwd: string): Promise<GitResult> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd, maxBuffer: MAX_BUFFER }, (error, stdout, stderr) => {
      let code = 0;
      if (error) {
        const raw = (error as NodeJS.ErrnoException & { code?: unknown }).code;
        code = typeof raw === 'number' ? raw : 1;
      }
      resolve({ stdout: String(stdout ?? ''), stderr: String(stderr ?? ''), code });
    });
  });
}

const rootCache = new Map<string, string | null>();

/**
 * Return the absolute path of the repository root containing `cwd`,
 * or null when `cwd` is not inside a git work tree.
 */
export async function getRepoRoot(cwd: string): Promise<string | null> {
  if (rootCache.has(cwd)) {
    return rootCache.get(cwd) ?? null;
  }
  const result = await runGit(['rev-parse', '--show-toplevel'], cwd);
  const root = result.code === 0 ? result.stdout.trim() || null : null;
  rootCache.set(cwd, root);
  return root;
}

export async function isGitRepo(cwd: string): Promise<boolean> {
  return (await getRepoRoot(cwd)) !== null;
}

export const UNCOMMITTED_SHA = /^0{40}$/;

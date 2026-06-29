import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** Large buffer so blame output for big files does not overflow. */
const MAX_BUFFER = 64 * 1024 * 1024;

export class GitError extends Error {
  constructor(
    message: string,
    public readonly args: string[],
    public readonly stderr: string,
  ) {
    super(message);
    this.name = 'GitError';
  }
}

/**
 * Run a git command and return its stdout.
 * All git invocations in todoharvest should go through this helper so that
 * error handling and buffer limits stay consistent.
 */
export async function runGit(args: string[], cwd: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync('git', args, {
      cwd,
      maxBuffer: MAX_BUFFER,
      encoding: 'utf8',
    });
    return stdout;
  } catch (err) {
    const e = err as NodeJS.ErrnoException & { stderr?: string };
    if (e.code === 'ENOENT') {
      throw new GitError('git executable not found in PATH', args, '');
    }
    const stderr = typeof e.stderr === 'string' ? e.stderr.trim() : '';
    throw new GitError(
      `git ${args[0] ?? ''} failed${stderr ? `: ${stderr}` : ''}`,
      args,
      stderr,
    );
  }
}

export async function isGitRepo(cwd: string): Promise<boolean> {
  try {
    const out = await runGit(['rev-parse', '--is-inside-work-tree'], cwd);
    return out.trim() === 'true';
  } catch {
    return false;
  }
}

export async function getRepoRoot(cwd: string): Promise<string | null> {
  try {
    const out = await runGit(['rev-parse', '--show-toplevel'], cwd);
    return out.trim() || null;
  } catch {
    return null;
  }
}

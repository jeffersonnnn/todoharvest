import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const UNCOMMITTED_HASH = /^0{40}$/;
const HEADER_LINE = /^([0-9a-f]{40}) (\d+) (\d+)(?: (\d+))?$/;
const MAX_BUFFER = 64 * 1024 * 1024;

export interface BlameInfo {
  /** Full commit hash, or all zeros for uncommitted lines. */
  commit: string;
  author: string;
  email: string;
  /** Author date of the commit, or null when the line is not yet committed. */
  date: Date | null;
  uncommitted: boolean;
}

interface CommitMeta {
  author: string;
  email: string;
  time: number | null;
}

const UNKNOWN_AUTHOR = "unknown";

function emptyMeta(): CommitMeta {
  return { author: UNKNOWN_AUTHOR, email: "", time: null };
}

function stripMail(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Parse `git blame --porcelain` output into a map keyed by final (1-based)
 * line number.
 *
 * In porcelain mode git only prints the author headers the first time a
 * commit appears in the output; subsequent lines from the same commit carry
 * only the hash line. We therefore cache metadata per commit hash and reuse
 * it for later occurrences.
 */
export function parsePorcelain(output: string): Map<number, BlameInfo> {
  const result = new Map<number, BlameInfo>();
  const commits = new Map<string, CommitMeta>();
  const lines = output.split("\n");

  let currentHash: string | null = null;
  let currentLine = 0;

  for (const line of lines) {
    if (currentHash === null) {
      const header = HEADER_LINE.exec(line);
      if (!header) continue;
      currentHash = header[1];
      currentLine = Number(header[3]);
      if (!commits.has(currentHash)) {
        commits.set(currentHash, emptyMeta());
      }
      continue;
    }

    // A tab-prefixed line holds the source content and ends the entry.
    if (line.startsWith("\t")) {
      const meta = commits.get(currentHash) ?? emptyMeta();
      const uncommitted = UNCOMMITTED_HASH.test(currentHash);
      result.set(currentLine, {
        commit: currentHash,
        author: meta.author,
        email: meta.email,
        date: uncommitted || meta.time === null ? null : new Date(meta.time * 1000),
        uncommitted,
      });
      currentHash = null;
      continue;
    }

    const meta = commits.get(currentHash);
    if (!meta) continue;

    const spaceIdx = line.indexOf(" ");
    const key = spaceIdx === -1 ? line : line.slice(0, spaceIdx);
    const value = spaceIdx === -1 ? "" : line.slice(spaceIdx + 1);

    switch (key) {
      case "author":
        meta.author = value || UNKNOWN_AUTHOR;
        break;
      case "author-mail":
        meta.email = stripMail(value);
        break;
      case "author-time": {
        const time = Number(value);
        meta.time = Number.isFinite(time) ? time : null;
        break;
      }
      default:
        break;
    }
  }

  return result;
}

const fileCache = new Map<string, Promise<Map<number, BlameInfo>>>();

/**
 * Run git blame for a file and return blame info for every line.
 * Results are cached per absolute path for the lifetime of the process.
 * Returns an empty map if the file is untracked or git is unavailable.
 */
export function blameFile(filePath: string): Promise<Map<number, BlameInfo>> {
  const absolute = path.resolve(filePath);
  const cached = fileCache.get(absolute);
  if (cached) return cached;

  const pending = execFileAsync(
    "git",
    ["blame", "--porcelain", "--", path.basename(absolute)],
    { cwd: path.dirname(absolute), maxBuffer: MAX_BUFFER, encoding: "utf8" },
  )
    .then(({ stdout }) => parsePorcelain(stdout))
    .catch(() => new Map<number, BlameInfo>());

  fileCache.set(absolute, pending);
  return pending;
}

/** Look up blame info for a single 1-based line number. */
export async function blameLine(filePath: string, line: number): Promise<BlameInfo | undefined> {
  const info = await blameFile(filePath);
  return info.get(line);
}

/** Clear the per-file blame cache (mainly useful for tests and watch modes). */
export function clearBlameCache(): void {
  fileCache.clear();
}

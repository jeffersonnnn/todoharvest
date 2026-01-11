/**
 * Line-level tag matching for TODO/FIXME-style comments.
 *
 * Fixes in this revision:
 *  - The pattern no longer uses the `g` flag. A shared global RegExp keeps
 *    `lastIndex` between calls, so after a hit the next line was searched from
 *    a stale offset and could be silently skipped.
 *  - Tags must stand alone as words: `TODOS`, `mastodon` and `XXXL` no longer
 *    match `TODO` / `XXX`.
 *  - Tag names are regex-escaped, so custom tags like `NOTE+` or `@todo` are
 *    matched literally instead of being interpreted as patterns.
 *  - An empty tag list used to build an empty alternation `()` that matched
 *    every line. It now matches nothing.
 *  - Longer tags are tried first so overlapping tags (e.g. `FIX` and `FIXME`)
 *    resolve to the most specific one.
 *  - Trailing block-comment terminators (`*` + `/`, `-->`) are stripped from
 *    the captured text.
 */

export interface TagMatch {
  /** Tag as written in the configuration (canonical casing). */
  tag: string;
  /** Comment text following the tag, trimmed. */
  text: string;
  /** Zero-based column where the tag starts. */
  column: number;
  /** Optional assignee from `TODO(alice): ...` syntax. */
  assignee?: string;
}

export interface MatcherOptions {
  /** Match tags case-sensitively. Defaults to true. */
  caseSensitive?: boolean;
  /** Only accept tags that appear after a comment marker. Defaults to true. */
  requireCommentPrefix?: boolean;
}

export interface Matcher {
  match(line: string): TagMatch | null;
}

const COMMENT_PREFIXES = ['//', '#', '/*', '*', '<!--', '--', ';', '%', "'"];

const WORD_CHAR = 'A-Za-z0-9_';

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (tag.length === 0 || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  // Longest first so `FIXME` wins over `FIX` in the alternation.
  return result.sort((a, b) => b.length - a.length);
}

export function buildTagPattern(tags: readonly string[], caseSensitive = true): RegExp | null {
  const normalized = normalizeTags(tags);
  if (normalized.length === 0) return null;

  const alternation = normalized.map(escapeRegExp).join('|');
  const source =
    `(?<![${WORD_CHAR}])(${alternation})(?![${WORD_CHAR}])` +
    `(?:\\(([^)]*)\\))?` +
    `\\s*[:\\-]?\\s*(.*)$`;

  // Intentionally no `g` flag: see module comment.
  return new RegExp(source, caseSensitive ? '' : 'i');
}

function hasCommentPrefix(before: string): boolean {
  const trimmed = before.trimStart();
  if (trimmed.length === 0) return false;
  return COMMENT_PREFIXES.some((prefix) => before.includes(prefix));
}

function cleanText(text: string): string {
  return text
    .replace(/\*\/\s*$/, '')
    .replace(/-->\s*$/, '')
    .trim();
}

export function createMatcher(tags: readonly string[], options: MatcherOptions = {}): Matcher {
  const caseSensitive = options.caseSensitive ?? true;
  const requireCommentPrefix = options.requireCommentPrefix ?? true;
  const pattern = buildTagPattern(tags, caseSensitive);

  const canonical = new Map<string, string>();
  for (const tag of normalizeTags(tags)) {
    canonical.set(caseSensitive ? tag : tag.toLowerCase(), tag);
  }

  return {
    match(line: string): TagMatch | null {
      if (!pattern) return null;

      const result = pattern.exec(line);
      if (!result || result.index === undefined) return null;

      const column = result.index;
      if (requireCommentPrefix && !hasCommentPrefix(line.slice(0, column))) {
        return null;
      }

      const rawTag = result[1];
      const key = caseSensitive ? rawTag : rawTag.toLowerCase();
      const assignee = result[2]?.trim();

      return {
        tag: canonical.get(key) ?? rawTag,
        text: cleanText(result[3] ?? ''),
        column,
        ...(assignee ? { assignee } : {}),
      };
    },
  };
}

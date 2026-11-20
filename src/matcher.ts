/**
 * Tag matching for TODO-style comments.
 *
 * The matcher compiles all configured tags into a single regular expression
 * once, instead of rebuilding a pattern for every line or file. Tags are
 * sorted longest-first so that overlapping tags (e.g. "TODO" and "TODOS")
 * resolve to the most specific match.
 */

export interface TagMatch {
  /** Canonical tag as written in the configuration (e.g. "FIXME"). */
  tag: string;
  /** Optional owner written as TAG(owner). */
  owner?: string;
  /** Comment text following the tag, trimmed. */
  text: string;
  /** 1-based column where the tag starts. */
  column: number;
}

export interface Matcher {
  readonly tags: readonly string[];
  match(line: string): TagMatch | null;
}

export interface MatcherOptions {
  caseSensitive?: boolean;
}

const COMMENT_PREFIX = String.raw`(?:\/\/+|#+|\/\*+|\*+|--|;+|<!--|%+)`;
const TRAILING_CLOSER = /\s*(?:\*\/|-->)\s*$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag) continue;
    const key = tag.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  return result;
}

export function createMatcher(tags: readonly string[], options: MatcherOptions = {}): Matcher {
  const normalized = normalizeTags(tags);
  if (normalized.length === 0) {
    throw new Error('todoharvest: at least one tag must be configured');
  }

  const caseSensitive = options.caseSensitive ?? true;
  const alternation = [...normalized]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|');

  const pattern = new RegExp(
    `${COMMENT_PREFIX}\\s*(${alternation})\\b(?:\\(([^)]*)\\))?\\s*[:\\-]?\\s*(.*)$`,
    caseSensitive ? '' : 'i',
  );

  const canonical = new Map<string, string>(
    normalized.map((tag) => [caseSensitive ? tag : tag.toUpperCase(), tag]),
  );

  return {
    tags: normalized,
    match(line: string): TagMatch | null {
      const result = pattern.exec(line);
      if (!result || result.index === undefined) return null;

      const [full, rawTag, rawOwner, rawText] = result;
      const key = caseSensitive ? rawTag : rawTag.toUpperCase();
      const tag = canonical.get(key) ?? rawTag;
      const tagOffset = full.indexOf(rawTag);
      const owner = rawOwner?.trim();

      return {
        tag,
        owner: owner ? owner : undefined,
        text: (rawText ?? '').replace(TRAILING_CLOSER, '').trim(),
        column: result.index + tagOffset + 1,
      };
    },
  };
}

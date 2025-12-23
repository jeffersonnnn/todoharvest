/**
 * Tag matching logic, split out of the scanner so it can be unit tested
 * in isolation and so the compiled regex is built once per tag set
 * rather than once per file.
 */

export interface TagMatch {
  /** The tag that matched, e.g. "TODO" or "FIXME". */
  tag: string;
  /** Comment text following the tag, with comment terminators stripped. */
  text: string;
  /** 1-based column where the tag starts on the line. */
  column: number;
  /** Optional owner written as TODO(alice): ... */
  owner?: string;
}

export type TagMatcher = (line: string) => TagMatch | null;

/**
 * Common single-line and block comment openers across the languages we
 * expect to encounter: C-style, shell/Python, SQL/Lua, HTML, Lisp, LaTeX.
 */
const COMMENT_PREFIX = String.raw`(?:\/\/+|#+|\/\*+|\*|--|<!--|;+|%)`;

const TRAILING_TERMINATORS = /\s*(?:\*\/|-->)\s*$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanText(raw: string): string {
  return raw.replace(TRAILING_TERMINATORS, '').trim();
}

/**
 * Builds a matcher for the given tags. Tags are matched case-sensitively
 * so that prose like "things to do" or "todo list" does not trigger.
 */
export function createTagMatcher(tags: readonly string[]): TagMatcher {
  const uniqueTags = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean)));

  if (uniqueTags.length === 0) {
    return () => null;
  }

  // Longest first so that e.g. "TODO_LATER" wins over "TODO" if both are configured.
  const alternation = [...uniqueTags]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|');

  const pattern = new RegExp(
    String.raw`${COMMENT_PREFIX}\s*(${alternation})\b(?:\(([^)]*)\))?\s*:?\s*(.*)$`
  );

  return (line: string): TagMatch | null => {
    // Cheap substring prefilter: most lines contain no tag at all.
    if (!uniqueTags.some((tag) => line.includes(tag))) {
      return null;
    }

    const match = pattern.exec(line);
    if (!match) {
      return null;
    }

    const [whole, tag, owner, rest] = match;
    const column = match.index + whole.indexOf(tag) + 1;
    const trimmedOwner = owner?.trim();

    return {
      tag,
      text: cleanText(rest ?? ''),
      column,
      ...(trimmedOwner ? { owner: trimmedOwner } : {}),
    };
  };
}

import { DEFAULT_TAGS, ScanOptions, TodoItem } from './types';

/**
 * Comment openers we recognize before a tag. Covers C-style (//, /*, *),
 * shell/Python (#), HTML (<!--), SQL/Lua (--), and Lisp/INI (;).
 */
const COMMENT_PREFIX = '(?:\\/\\/+|\\/\\*+|#+|<!--|--|;+|\\*)';

const TRAILING_TERMINATOR = /\s*(?:\*\/|-->)\s*$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a regular expression that matches a comment containing one of the
 * given tags. Capture groups: 1 = tag, 2 = assignee (optional), 3 = text.
 */
export function buildTagPattern(tags: readonly string[], caseSensitive = false): RegExp {
  const cleaned = tags.map((t) => t.trim()).filter((t) => t.length > 0);
  if (cleaned.length === 0) {
    throw new Error('At least one tag must be provided');
  }
  const alternation = cleaned.map(escapeRegExp).join('|');
  const source =
    COMMENT_PREFIX +
    '\\s*(' +
    alternation +
    ')\\b(?:\\(([^)]*)\\))?\\s*[:\\-]?\\s*(.*)$';
  return new RegExp(source, caseSensitive ? '' : 'i');
}

function canonicalTag(matched: string, tags: readonly string[], caseSensitive: boolean): string {
  if (caseSensitive) {
    return matched;
  }
  const upper = matched.toUpperCase();
  return tags.find((t) => t.toUpperCase() === upper) ?? upper;
}

/**
 * Scan the text content of a single file and return every tagged comment.
 * At most one item is reported per line.
 */
export function scanContent(content: string, file: string, options: ScanOptions = {}): TodoItem[] {
  const tags = options.tags && options.tags.length > 0 ? options.tags : DEFAULT_TAGS;
  const caseSensitive = options.caseSensitive ?? false;
  const pattern = buildTagPattern(tags, caseSensitive);
  const items: TodoItem[] = [];

  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i];
    const match = pattern.exec(lineText);
    if (!match) {
      continue;
    }

    const [, rawTag, rawAssignee, rawText] = match;
    const tagIndex = lineText.indexOf(rawTag, match.index);
    const text = (rawText ?? '').replace(TRAILING_TERMINATOR, '').trim();
    const assignee = rawAssignee?.trim();

    const item: TodoItem = {
      tag: canonicalTag(rawTag, tags, caseSensitive),
      text,
      file,
      line: i + 1,
      column: tagIndex + 1,
    };
    if (assignee) {
      item.assignee = assignee;
    }
    items.push(item);
  }

  return items;
}

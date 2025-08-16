/**
 * Tags recognized by default when no custom tag list is supplied.
 */
export const DEFAULT_TAGS: readonly string[] = ['TODO', 'FIXME', 'HACK', 'XXX'];

/**
 * A single tagged comment discovered in a source file.
 */
export interface TodoItem {
  /** Canonical (configured) tag name, e.g. "TODO". */
  tag: string;
  /** The comment text following the tag, trimmed of comment terminators. */
  text: string;
  /** Path of the file the item was found in. */
  file: string;
  /** 1-based line number. */
  line: number;
  /** 1-based column where the tag begins. */
  column: number;
  /** Optional assignee written as TODO(name): ... */
  assignee?: string;
}

export interface ScanOptions {
  /** Tags to look for. Defaults to DEFAULT_TAGS. */
  tags?: readonly string[];
  /** Whether tag matching is case sensitive. Defaults to false. */
  caseSensitive?: boolean;
}

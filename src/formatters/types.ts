/**
 * Shared contracts for output formatters.
 *
 * Formatters turn a list of harvested (and optionally blame-enriched)
 * entries into a string for stdout or a file. Each output format
 * (markdown, json, table) implements the `Formatter` interface and
 * registers itself with the formatter registry in `./index.ts`.
 */

export type OutputFormat = "markdown" | "json" | "table";

export type GroupBy = "file" | "tag" | "priority" | "author" | "none";

/**
 * The minimal shape a formatter needs. Harvested entries from the
 * scanner/blame/priority pipeline satisfy this structurally, so the
 * formatters stay decoupled from how entries are produced.
 */
export interface FormattableEntry {
  tag: string;
  text: string;
  file: string;
  line: number;
  priority: string;
  author?: string;
  date?: Date;
  stale?: boolean;
}

export interface FormatOptions {
  /** How entries should be grouped in the output. */
  groupBy: GroupBy;
  /** Whether to emit ANSI colors (only meaningful for terminal output). */
  color: boolean;
  /** Whether blame metadata (author/date) should be included. */
  includeBlame: boolean;
  /** Optional title used by formats that support a heading. */
  title?: string;
  /** Reference time used for computing relative ages. Defaults to now. */
  now?: Date;
}

export interface Formatter {
  /** Unique format identifier, e.g. "markdown". */
  readonly name: OutputFormat;
  /** File extension used when writing output to disk, without the dot. */
  readonly extension: string;
  /** Render the entries into a single string. */
  format(entries: FormattableEntry[], options: FormatOptions): string;
}

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  groupBy: "file",
  color: false,
  includeBlame: true,
};

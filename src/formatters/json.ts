import type { TodoEntry } from '../types';
import type { Formatter, FormatOptions } from './types';

export interface JsonFormatOptions extends FormatOptions {
  /** Number of spaces used for indentation. Use 0 for compact output. */
  indent?: number;
  /** Optional root directory recorded in the output metadata. */
  root?: string;
}

export interface JsonSummary {
  total: number;
  stale: number;
  byTag: Record<string, number>;
  byPriority: Record<string, number>;
}

export interface JsonReport {
  version: 1;
  generatedAt: string;
  root?: string;
  summary: JsonSummary;
  items: Record<string, unknown>[];
}

function increment(map: Record<string, number>, key: string | undefined): void {
  const k = key ?? 'unknown';
  map[k] = (map[k] ?? 0) + 1;
}

/**
 * Recursively converts values so the result is stable JSON:
 * Dates become ISO strings and undefined fields are dropped.
 */
function normalize(value: unknown): unknown {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(normalize);
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      if (inner === undefined) continue;
      out[key] = normalize(inner);
    }
    return out;
  }
  return value;
}

export function summarize(entries: TodoEntry[]): JsonSummary {
  const summary: JsonSummary = {
    total: entries.length,
    stale: 0,
    byTag: {},
    byPriority: {},
  };

  for (const entry of entries) {
    const record = entry as unknown as Record<string, unknown>;
    if (record.stale === true) summary.stale += 1;
    increment(summary.byTag, typeof record.tag === 'string' ? record.tag : undefined);
    increment(
      summary.byPriority,
      record.priority !== undefined ? String(record.priority) : undefined,
    );
  }

  return summary;
}

export function buildJsonReport(entries: TodoEntry[], options: JsonFormatOptions = {} as JsonFormatOptions): JsonReport {
  const report: JsonReport = {
    version: 1,
    generatedAt: new Date().toISOString(),
    summary: summarize(entries),
    items: entries.map((entry) => normalize(entry) as Record<string, unknown>),
  };
  if (options.root) {
    report.root = options.root;
  }
  return report;
}

export const jsonFormatter: Formatter = {
  name: 'json',
  format(entries: TodoEntry[], options?: FormatOptions): string {
    const opts = (options ?? {}) as JsonFormatOptions;
    const indent = typeof opts.indent === 'number' && opts.indent >= 0 ? opts.indent : 2;
    return JSON.stringify(buildJsonReport(entries, opts), null, indent) + '\n';
  },
} as Formatter;

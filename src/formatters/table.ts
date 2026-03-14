import type { TodoEntry } from '../types';
import type { Formatter, FormatOptions } from './types';

const ANSI = {
  reset: '\u001b[0m',
  bold: '\u001b[1m',
  dim: '\u001b[2m',
  red: '\u001b[31m',
  green: '\u001b[32m',
  yellow: '\u001b[33m',
  blue: '\u001b[34m',
  magenta: '\u001b[35m',
  cyan: '\u001b[36m',
  gray: '\u001b[90m',
} as const;

type Color = keyof typeof ANSI;

const ANSI_PATTERN = /\u001b\[[0-9;]*m/g;

const PRIORITY_ORDER: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const PRIORITY_COLORS: Record<string, Color> = {
  critical: 'magenta',
  high: 'red',
  medium: 'yellow',
  low: 'green',
};

const TAG_COLORS: Record<string, Color> = {
  FIXME: 'red',
  XXX: 'magenta',
  HACK: 'yellow',
  TODO: 'cyan',
};

const MAX_TEXT_WIDTH = 60;
const MAX_LOCATION_WIDTH = 48;

export function shouldUseColor(options?: FormatOptions): boolean {
  if (options && typeof options.color === 'boolean') {
    return options.color;
  }
  if (process.env.NO_COLOR !== undefined) {
    return false;
  }
  if (process.env.FORCE_COLOR !== undefined && process.env.FORCE_COLOR !== '0') {
    return true;
  }
  return Boolean(process.stdout.isTTY);
}

function paint(text: string, color: Color, enabled: boolean): string {
  return enabled ? `${ANSI[color]}${text}${ANSI.reset}` : text;
}

function visibleLength(text: string): number {
  return text.replace(ANSI_PATTERN, '').length;
}

function padEnd(text: string, width: number): string {
  const diff = width - visibleLength(text);
  return diff > 0 ? text + ' '.repeat(diff) : text;
}

function truncate(text: string, width: number): string {
  if (text.length <= width) {
    return text;
  }
  return width <= 1 ? text.slice(0, width) : `${text.slice(0, width - 1)}…`;
}

function truncateStart(text: string, width: number): string {
  if (text.length <= width) {
    return text;
  }
  return `…${text.slice(text.length - (width - 1))}`;
}

function formatDate(date: Date | string | undefined): string {
  if (!date) {
    return '-';
  }
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) {
    return '-';
  }
  return value.toISOString().slice(0, 10);
}

function comparePriority(a: TodoEntry, b: TodoEntry): number {
  const pa = PRIORITY_ORDER[String(a.priority)] ?? Number.MAX_SAFE_INTEGER;
  const pb = PRIORITY_ORDER[String(b.priority)] ?? Number.MAX_SAFE_INTEGER;
  if (pa !== pb) {
    return pa - pb;
  }
  if (a.file !== b.file) {
    return a.file < b.file ? -1 : 1;
  }
  return a.line - b.line;
}

interface Row {
  priority: string;
  tag: string;
  location: string;
  author: string;
  date: string;
  text: string;
}

function buildRow(entry: TodoEntry, color: boolean): Row {
  const priorityLabel = String(entry.priority ?? '-');
  const priorityColor = PRIORITY_COLORS[priorityLabel] ?? 'gray';
  const tagColor = TAG_COLORS[entry.tag.toUpperCase()] ?? 'blue';
  const location = truncateStart(`${entry.file}:${entry.line}`, MAX_LOCATION_WIDTH);
  const dateLabel = formatDate(entry.date);

  return {
    priority: paint(priorityLabel, priorityColor, color),
    tag: paint(entry.tag, tagColor, color),
    location: paint(location, 'gray', color),
    author: entry.author ?? '-',
    date: entry.stale ? paint(`${dateLabel} !`, 'red', color) : dateLabel,
    text: truncate(entry.text.trim(), MAX_TEXT_WIDTH),
  };
}

const COLUMNS: Array<{ key: keyof Row; title: string }> = [
  { key: 'priority', title: 'PRIORITY' },
  { key: 'tag', title: 'TAG' },
  { key: 'location', title: 'LOCATION' },
  { key: 'author', title: 'AUTHOR' },
  { key: 'date', title: 'DATE' },
  { key: 'text', title: 'TEXT' },
];

export const formatTable: Formatter = (entries: TodoEntry[], options?: FormatOptions): string => {
  const color = shouldUseColor(options);

  if (entries.length === 0) {
    return paint('No TODO comments found.', 'green', color) + '\n';
  }

  const rows = [...entries].sort(comparePriority).map((entry) => buildRow(entry, color));

  const widths = COLUMNS.map(({ key, title }) =>
    Math.max(title.length, ...rows.map((row) => visibleLength(row[key]))),
  );

  const header = COLUMNS.map(({ title }, i) => paint(padEnd(title, widths[i]), 'bold', color)).join('  ');
  const separator = paint(widths.map((w) => '─'.repeat(w)).join('  '), 'dim', color);
  const body = rows.map((row) =>
    COLUMNS.map(({ key }, i) => (i === COLUMNS.length - 1 ? row[key] : padEnd(row[key], widths[i]))).join('  '),
  );

  const staleCount = entries.filter((entry) => entry.stale).length;
  const summaryParts = [`${entries.length} item${entries.length === 1 ? '' : 's'}`];
  if (staleCount > 0) {
    summaryParts.push(paint(`${staleCount} stale`, 'red', color));
  }

  return [header, separator, ...body, '', paint(summaryParts.join(', '), 'dim', color), ''].join('\n');
};

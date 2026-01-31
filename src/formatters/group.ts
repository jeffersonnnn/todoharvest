import type { TodoItem } from '../types';
import type { FormatOptions } from './types';

export type GroupKey = FormatOptions['groupBy'];

export interface ItemGroup {
  key: string;
  items: TodoItem[];
}

const PRIORITY_ORDER: Record<string, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const UNKNOWN_AUTHOR = 'Unknown author';

function keyFor(item: TodoItem, by: GroupKey): string {
  switch (by) {
    case 'tag':
      return item.tag.toUpperCase();
    case 'priority':
      return item.priority;
    case 'author':
      return item.blame?.author ?? UNKNOWN_AUTHOR;
    case 'file':
    default:
      return item.file;
  }
}

function compareGroupKeys(a: string, b: string, by: GroupKey): number {
  if (by === 'priority') {
    return (PRIORITY_ORDER[a] ?? 99) - (PRIORITY_ORDER[b] ?? 99);
  }
  if (by === 'author') {
    if (a === UNKNOWN_AUTHOR) return 1;
    if (b === UNKNOWN_AUTHOR) return -1;
  }
  return a.localeCompare(b);
}

/**
 * Orders items inside a group: highest priority first, then stale items,
 * then by file and line so output is stable between runs.
 */
export function compareItems(a: TodoItem, b: TodoItem): number {
  const byPriority = (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
  if (byPriority !== 0) return byPriority;

  const byStale = Number(Boolean(b.stale)) - Number(Boolean(a.stale));
  if (byStale !== 0) return byStale;

  const byFile = a.file.localeCompare(b.file);
  if (byFile !== 0) return byFile;

  return a.line - b.line;
}

export function groupItems(items: TodoItem[], by: GroupKey): ItemGroup[] {
  const buckets = new Map<string, TodoItem[]>();

  for (const item of items) {
    const key = keyFor(item, by);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      buckets.set(key, [item]);
    }
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => compareGroupKeys(a, b, by))
    .map(([key, groupItems]) => ({
      key,
      items: [...groupItems].sort(compareItems),
    }));
}

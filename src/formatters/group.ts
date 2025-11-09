import type { FormattableEntry, GroupBy } from "./types";

export interface EntryGroup<T extends FormattableEntry = FormattableEntry> {
  key: string;
  entries: T[];
}

const PRIORITY_ORDER: readonly string[] = ["critical", "high", "medium", "low"];

/**
 * Numeric rank for a priority label; lower ranks sort first.
 * Unknown labels sort after all known ones.
 */
export function priorityRank(priority: string): number {
  const idx = PRIORITY_ORDER.indexOf(priority.toLowerCase());
  return idx === -1 ? PRIORITY_ORDER.length : idx;
}

/**
 * Default ordering inside a group: priority first, then stale items,
 * then file path and line number for stable output.
 */
export function compareEntries(a: FormattableEntry, b: FormattableEntry): number {
  const byPriority = priorityRank(a.priority) - priorityRank(b.priority);
  if (byPriority !== 0) return byPriority;

  const byStale = Number(Boolean(b.stale)) - Number(Boolean(a.stale));
  if (byStale !== 0) return byStale;

  const byFile = a.file.localeCompare(b.file);
  if (byFile !== 0) return byFile;

  return a.line - b.line;
}

function keyFor(entry: FormattableEntry, groupBy: GroupBy): string {
  switch (groupBy) {
    case "file":
      return entry.file;
    case "tag":
      return entry.tag.toUpperCase();
    case "priority":
      return entry.priority.toLowerCase();
    case "author":
      return entry.author ?? "Unknown";
    case "none":
      return "";
  }
}

function compareGroupKeys(a: string, b: string, groupBy: GroupBy): number {
  if (groupBy === "priority") {
    return priorityRank(a) - priorityRank(b);
  }
  return a.localeCompare(b);
}

/**
 * Split entries into ordered groups. Entries within each group are
 * sorted with `compareEntries`; groups themselves are sorted by key
 * (priority groups follow severity order rather than alphabetical).
 */
export function groupEntries<T extends FormattableEntry>(
  entries: readonly T[],
  groupBy: GroupBy,
): EntryGroup<T>[] {
  const buckets = new Map<string, T[]>();

  for (const entry of entries) {
    const key = keyFor(entry, groupBy);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(entry);
    } else {
      buckets.set(key, [entry]);
    }
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => compareGroupKeys(a, b, groupBy))
    .map(([key, group]) => ({ key, entries: [...group].sort(compareEntries) }));
}

import type { Priority, TodoEntry } from './types';
import { ageInDays, isOlderThan } from './time';

/**
 * Base weight per tag. Unknown/custom tags fall back to DEFAULT_TAG_WEIGHT
 * so user-configured tags still participate in sorting.
 */
const TAG_WEIGHTS: Readonly<Record<string, number>> = {
  FIXME: 3,
  XXX: 3,
  HACK: 2,
  TODO: 1,
};

const DEFAULT_TAG_WEIGHT = 1;

/** Extra weight granted once an entry crosses the stale threshold. */
const STALE_BONUS = 2;

/** Extra weight for entries older than twice the stale threshold. */
const VERY_STALE_BONUS = 1;

const HIGH_THRESHOLD = 4;
const MEDIUM_THRESHOLD = 2;

export const PRIORITY_ORDER: Readonly<Record<Priority, number>> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function tagWeight(tag: string): number {
  return TAG_WEIGHTS[tag.toUpperCase()] ?? DEFAULT_TAG_WEIGHT;
}

export function isStale(
  entry: TodoEntry,
  staleDays: number,
  now: Date = new Date(),
): boolean {
  return isOlderThan(entry.blame?.date, staleDays, now);
}

/**
 * Numeric score combining tag severity and age. Exposed separately from
 * inferPriority so callers can sort entries within the same bucket.
 */
export function priorityScore(
  entry: TodoEntry,
  staleDays: number,
  now: Date = new Date(),
): number {
  let score = tagWeight(entry.tag);

  if (isStale(entry, staleDays, now)) {
    score += STALE_BONUS;
    if (isOlderThan(entry.blame?.date, staleDays * 2, now)) {
      score += VERY_STALE_BONUS;
    }
  }

  return score;
}

export function inferPriority(
  entry: TodoEntry,
  staleDays: number,
  now: Date = new Date(),
): Priority {
  const score = priorityScore(entry, staleDays, now);
  if (score >= HIGH_THRESHOLD) {
    return 'high';
  }
  if (score >= MEDIUM_THRESHOLD) {
    return 'medium';
  }
  return 'low';
}

/**
 * Comparator ordering entries by priority bucket, then by score, then by
 * age (oldest first), and finally by location for stable output.
 */
export function comparePriority(
  staleDays: number,
  now: Date = new Date(),
): (a: TodoEntry, b: TodoEntry) => number {
  return (a, b) => {
    const bucket =
      PRIORITY_ORDER[inferPriority(a, staleDays, now)] -
      PRIORITY_ORDER[inferPriority(b, staleDays, now)];
    if (bucket !== 0) {
      return bucket;
    }

    const score = priorityScore(b, staleDays, now) - priorityScore(a, staleDays, now);
    if (score !== 0) {
      return score;
    }

    const ageA = a.blame?.date ? ageInDays(a.blame.date, now) : -1;
    const ageB = b.blame?.date ? ageInDays(b.blame.date, now) : -1;
    if (ageA !== ageB) {
      return ageB - ageA;
    }

    const file = a.file.localeCompare(b.file);
    return file !== 0 ? file : a.line - b.line;
  };
}

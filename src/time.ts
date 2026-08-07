/**
 * Small, dependency-free helpers for working with commit dates and ages.
 *
 * These were previously inlined in priority.ts. They live here so the
 * formatters and CI checks can share one definition of "age".
 */

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type DateInput = Date | string | number;

/**
 * Normalize a date-like value into a Date. Returns null if the input
 * cannot be parsed, so callers can treat it as "unknown age" without
 * special-casing NaN.
 */
export function toDate(value: DateInput | null | undefined): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Whole days elapsed between `date` and `now`. Future dates (e.g. from
 * clock skew on the committing machine) are clamped to zero.
 */
export function ageInDays(date: DateInput, now: Date = new Date()): number {
  const parsed = toDate(date);
  if (!parsed) {
    return 0;
  }
  const diff = now.getTime() - parsed.getTime();
  return diff <= 0 ? 0 : Math.floor(diff / MS_PER_DAY);
}

/**
 * True when `date` is strictly older than `days` days. A non-positive
 * threshold disables the check entirely.
 */
export function isOlderThan(
  date: DateInput | null | undefined,
  days: number,
  now: Date = new Date(),
): boolean {
  if (days <= 0) {
    return false;
  }
  const parsed = toDate(date);
  if (!parsed) {
    return false;
  }
  return ageInDays(parsed, now) > days;
}

/**
 * Compact human-readable age, e.g. "today", "4d", "3w", "5mo", "2y".
 */
export function formatAge(days: number): string {
  if (days < 1) {
    return 'today';
  }
  if (days < 14) {
    return `${days}d`;
  }
  if (days < 60) {
    return `${Math.floor(days / 7)}w`;
  }
  if (days < 365) {
    return `${Math.floor(days / 30)}mo`;
  }
  return `${Math.floor(days / 365)}y`;
}

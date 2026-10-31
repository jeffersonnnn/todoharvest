/**
 * Time helpers shared by blame enrichment, staleness checks and formatters.
 *
 * All functions accept an optional `now` argument so behaviour is
 * deterministic under test and consistent within a single harvest run.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

const UNIT_DAYS: Record<string, number> = {
  d: 1,
  w: 7,
  m: 30,
  y: 365,
};

/**
 * Returns true when the value is a Date holding a real timestamp.
 */
export function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/**
 * Whole days elapsed between `date` and `now`.
 * Future dates (clock skew, rebased commits) are clamped to 0.
 */
export function daysSince(date: Date, now: Date = new Date()): number {
  if (!isValidDate(date)) return 0;
  const diff = now.getTime() - date.getTime();
  return diff <= 0 ? 0 : Math.floor(diff / DAY_MS);
}

/**
 * Alias kept for readability at call sites that talk about "age".
 */
export const ageInDays = daysSince;

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/**
 * Formats a day count as a compact, human-friendly age.
 *
 *   0   -> "today"
 *   1   -> "1 day"
 *   10  -> "1 week"
 *   45  -> "1 month"
 *   800 -> "2 years"
 */
export function formatAge(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return 'today';
  const d = Math.floor(days);
  if (d < 7) return plural(d, 'day');
  if (d < 30) return plural(Math.floor(d / 7), 'week');
  if (d < 365) return plural(Math.floor(d / 30), 'month');
  return plural(Math.floor(d / 365), 'year');
}

/**
 * Formats a date relative to `now`, e.g. "3 weeks ago" or "today".
 * Returns "unknown" for missing or invalid dates (uncommitted lines).
 */
export function formatRelative(date: Date | undefined, now: Date = new Date()): string {
  if (!date || !isValidDate(date)) return 'unknown';
  const age = formatAge(daysSince(date, now));
  return age === 'today' ? age : `${age} ago`;
}

/**
 * Formats a date as YYYY-MM-DD (UTC) for stable markdown/JSON output.
 */
export function formatISODate(date: Date | undefined): string {
  if (!date || !isValidDate(date)) return '';
  return date.toISOString().slice(0, 10);
}

/**
 * True when `date` is strictly older than `thresholdDays`.
 * Missing dates are never considered stale.
 */
export function isStale(
  date: Date | undefined,
  thresholdDays: number,
  now: Date = new Date(),
): boolean {
  if (!date || !isValidDate(date)) return false;
  if (!Number.isFinite(thresholdDays) || thresholdDays < 0) return false;
  return daysSince(date, now) > thresholdDays;
}

/**
 * Parses a duration into days. Accepts plain numbers ("90") or a number
 * with a unit suffix: d (days), w (weeks), m (months), y (years).
 * Whitespace and case are ignored. Throws on unrecognised input so that
 * typos in config or CLI flags surface immediately.
 */
export function parseDuration(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) {
      throw new Error(`Invalid duration: ${input}`);
    }
    return Math.floor(input);
  }

  const match = /^(\d+)\s*([dwmy])?$/i.exec(input.trim());
  if (!match) {
    throw new Error(
      `Invalid duration "${input}". Use a number of days or a suffix like 30d, 6w, 3m, 1y.`,
    );
  }

  const amount = Number(match[1]);
  const unit = (match[2] ?? 'd').toLowerCase();
  return amount * UNIT_DAYS[unit];
}

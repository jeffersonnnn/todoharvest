export type Priority = 'high' | 'medium' | 'low';

const DAY_MS = 24 * 60 * 60 * 1000;

const TAG_BASE_SCORE: Record<string, number> = {
  FIXME: 3,
  XXX: 3,
  HACK: 2,
  TODO: 1,
};

export interface PriorityInput {
  tag: string;
  date?: Date | null;
  now?: Date;
  staleDays: number;
}

export interface PriorityResult {
  priority: Priority;
  score: number;
  ageDays: number | null;
  stale: boolean;
}

export function ageInDays(date: Date, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / DAY_MS));
}

/**
 * Infers a priority from the tag type and the age of the comment.
 * Stale items get a bump, and very old items (3x the threshold) get another.
 */
export function inferPriority(input: PriorityInput): PriorityResult {
  const now = input.now ?? new Date();
  let score = TAG_BASE_SCORE[input.tag.toUpperCase()] ?? 1;

  let ageDays: number | null = null;
  let stale = false;

  if (input.date) {
    ageDays = ageInDays(input.date, now);
    stale = ageDays >= input.staleDays;
    if (stale) score += 1;
    if (ageDays >= input.staleDays * 3) score += 1;
  }

  return { priority: scoreToPriority(score), score, ageDays, stale };
}

export function scoreToPriority(score: number): Priority {
  if (score >= 3) return 'high';
  if (score === 2) return 'medium';
  return 'low';
}

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function comparePriority(a: Priority, b: Priority): number {
  return PRIORITY_ORDER[a] - PRIORITY_ORDER[b];
}

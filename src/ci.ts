/**
 * CI limit evaluation.
 *
 * Given the harvested entries and the user's limits, decide whether the run
 * should fail and explain why. Kept generic over the entry type so it does
 * not depend on how staleness is computed elsewhere.
 */

export interface CiLimits {
  /** Maximum number of entries allowed before failing. */
  maxCount?: number;
  /** Fail when at least one entry is stale. */
  failOnStale: boolean;
}

export type CiViolationCode = 'max-count' | 'stale';

export interface CiViolation {
  code: CiViolationCode;
  message: string;
}

export interface CiResult {
  ok: boolean;
  exitCode: number;
  total: number;
  staleCount: number;
  violations: CiViolation[];
}

/** Exit code used when one or more CI limits are exceeded. */
export const EXIT_LIMIT_EXCEEDED = 1;
/** Exit code used for usage/configuration errors. */
export const EXIT_USAGE_ERROR = 2;

export function evaluateCiLimits<T>(
  entries: readonly T[],
  limits: CiLimits,
  isStale: (entry: T) => boolean,
): CiResult {
  const total = entries.length;
  const staleCount = entries.reduce((n, e) => (isStale(e) ? n + 1 : n), 0);
  const violations: CiViolation[] = [];

  if (limits.maxCount !== undefined && total > limits.maxCount) {
    violations.push({
      code: 'max-count',
      message: `Found ${total} item${total === 1 ? '' : 's'}, exceeding --max-count of ${limits.maxCount}`,
    });
  }

  if (limits.failOnStale && staleCount > 0) {
    violations.push({
      code: 'stale',
      message: `Found ${staleCount} stale item${staleCount === 1 ? '' : 's'} (--fail-on-stale)`,
    });
  }

  const ok = violations.length === 0;
  return {
    ok,
    exitCode: ok ? 0 : EXIT_LIMIT_EXCEEDED,
    total,
    staleCount,
    violations,
  };
}

/**
 * Render violations as human-readable lines suitable for stderr.
 * Returns an empty string when the result is ok.
 */
export function formatCiResult(result: CiResult): string {
  if (result.ok) return '';
  const lines = result.violations.map((v) => `todoharvest: ${v.message}`);
  return lines.join('\n') + '\n';
}

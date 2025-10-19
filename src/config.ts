import * as fs from 'fs';
import * as path from 'path';

export type OutputFormat = 'markdown' | 'json' | 'table';

export interface HarvestConfig {
  /** Comment tags to search for, matched case-sensitively. */
  tags: string[];
  /** Glob-like path prefixes or extensions to include. Empty means everything. */
  include: string[];
  /** Additional patterns to ignore on top of .gitignore. */
  exclude: string[];
  /** Whether to honour .gitignore files found in the scanned tree. */
  respectGitignore: boolean;
  /** Items whose blame date is older than this many days are flagged stale. */
  staleDays: number;
  /** Fail (exit non-zero) when more than this many items are found. */
  maxCount?: number;
  /** Fail (exit non-zero) when any stale item is found. */
  failOnStale: boolean;
  /** Default output format when --format is not given. */
  format: OutputFormat;
  /** Base weight per tag used when inferring priority. Higher is more urgent. */
  tagWeights: Record<string, number>;
}

export const CONFIG_FILENAMES = ['.todoharvestrc', '.todoharvestrc.json'];

export const DEFAULT_CONFIG: HarvestConfig = {
  tags: ['TODO', 'FIXME', 'HACK', 'XXX'],
  include: [],
  exclude: ['node_modules', 'dist', '.git'],
  respectGitignore: true,
  staleDays: 90,
  maxCount: undefined,
  failOnStale: false,
  format: 'markdown',
  tagWeights: {
    FIXME: 3,
    XXX: 3,
    HACK: 2,
    TODO: 1,
  },
};

const VALID_FORMATS: OutputFormat[] = ['markdown', 'json', 'table'];

export class ConfigError extends Error {
  constructor(message: string, public readonly source?: string) {
    super(source ? `${source}: ${message}` : message);
    this.name = 'ConfigError';
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

/**
 * Validates an arbitrary parsed object and returns the recognised subset of
 * HarvestConfig. Unknown keys are ignored so config files stay forward compatible.
 */
export function validateConfig(raw: unknown, source?: string): Partial<HarvestConfig> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ConfigError('configuration must be a JSON object', source);
  }

  const input = raw as Record<string, unknown>;
  const result: Partial<HarvestConfig> = {};

  for (const key of ['tags', 'include', 'exclude'] as const) {
    if (input[key] !== undefined) {
      if (!isStringArray(input[key])) {
        throw new ConfigError(`"${key}" must be an array of strings`, source);
      }
      result[key] = input[key] as string[];
    }
  }

  if (result.tags && result.tags.length === 0) {
    throw new ConfigError('"tags" must contain at least one tag', source);
  }

  for (const key of ['respectGitignore', 'failOnStale'] as const) {
    if (input[key] !== undefined) {
      if (typeof input[key] !== 'boolean') {
        throw new ConfigError(`"${key}" must be a boolean`, source);
      }
      result[key] = input[key] as boolean;
    }
  }

  if (input.staleDays !== undefined) {
    const days = input.staleDays;
    if (typeof days !== 'number' || !Number.isFinite(days) || days < 0) {
      throw new ConfigError('"staleDays" must be a non-negative number', source);
    }
    result.staleDays = days;
  }

  if (input.maxCount !== undefined) {
    const max = input.maxCount;
    if (typeof max !== 'number' || !Number.isInteger(max) || max < 0) {
      throw new ConfigError('"maxCount" must be a non-negative integer', source);
    }
    result.maxCount = max;
  }

  if (input.format !== undefined) {
    if (!VALID_FORMATS.includes(input.format as OutputFormat)) {
      throw new ConfigError(
        `"format" must be one of: ${VALID_FORMATS.join(', ')}`,
        source,
      );
    }
    result.format = input.format as OutputFormat;
  }

  if (input.tagWeights !== undefined) {
    const weights = input.tagWeights;
    if (weights === null || typeof weights !== 'object' || Array.isArray(weights)) {
      throw new ConfigError('"tagWeights" must be an object of tag -> number', source);
    }
    const parsed: Record<string, number> = {};
    for (const [tag, weight] of Object.entries(weights as Record<string, unknown>)) {
      if (typeof weight !== 'number' || !Number.isFinite(weight)) {
        throw new ConfigError(`weight for tag "${tag}" must be a number`, source);
      }
      parsed[tag] = weight;
    }
    result.tagWeights = parsed;
  }

  return result;
}

/**
 * Merges partial configs left to right. tagWeights are merged per key so a
 * user can tweak one tag without redefining the rest.
 */
export function mergeConfig(
  base: HarvestConfig,
  ...overrides: Array<Partial<HarvestConfig> | undefined>
): HarvestConfig {
  let merged: HarvestConfig = { ...base, tagWeights: { ...base.tagWeights } };
  for (const override of overrides) {
    if (!override) continue;
    const defined = Object.fromEntries(
      Object.entries(override).filter(([, v]) => v !== undefined),
    ) as Partial<HarvestConfig>;
    merged = {
      ...merged,
      ...defined,
      tagWeights: { ...merged.tagWeights, ...(defined.tagWeights ?? {}) },
    };
  }
  return merged;
}

function readJson(filePath: string): unknown {
  const text = fs.readFileSync(filePath, 'utf8');
  try {
    return JSON.parse(text);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new ConfigError(`invalid JSON (${reason})`, filePath);
  }
}

/**
 * Locates a config file in `cwd`. Dedicated rc files take precedence over a
 * "todoharvest" key in package.json.
 */
export function findConfigFile(cwd: string): { path: string; fromPackageJson: boolean } | undefined {
  for (const name of CONFIG_FILENAMES) {
    const candidate = path.join(cwd, name);
    if (fs.existsSync(candidate)) {
      return { path: candidate, fromPackageJson: false };
    }
  }

  const pkgPath = path.join(cwd, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = readJson(pkgPath) as Record<string, unknown> | null;
    if (pkg && typeof pkg === 'object' && 'todoharvest' in pkg) {
      return { path: pkgPath, fromPackageJson: true };
    }
  }

  return undefined;
}

/**
 * Loads the effective configuration: defaults, then the discovered (or
 * explicitly given) config file, then any CLI overrides.
 */
export function loadConfig(
  cwd: string = process.cwd(),
  explicitPath?: string,
  cliOverrides?: Partial<HarvestConfig>,
): HarvestConfig {
  let fileConfig: Partial<HarvestConfig> | undefined;

  if (explicitPath) {
    const resolved = path.resolve(cwd, explicitPath);
    if (!fs.existsSync(resolved)) {
      throw new ConfigError('config file not found', resolved);
    }
    fileConfig = validateConfig(readJson(resolved), resolved);
  } else {
    const found = findConfigFile(cwd);
    if (found) {
      const raw = readJson(found.path);
      const section = found.fromPackageJson
        ? (raw as Record<string, unknown>).todoharvest
        : raw;
      fileConfig = validateConfig(section, found.path);
    }
  }

  return mergeConfig(DEFAULT_CONFIG, fileConfig, cliOverrides);
}

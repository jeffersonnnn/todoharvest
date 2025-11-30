import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';

export type OutputFormat = 'markdown' | 'json' | 'table';
export type GroupBy = 'tag' | 'file' | 'author' | 'priority';
export type ColorMode = 'auto' | 'always' | 'never';

export interface HarvestConfig {
  tags: string[];
  include: string[];
  exclude: string[];
  staleDays: number;
  format: OutputFormat;
  groupBy: GroupBy;
  color: ColorMode;
  maxCount: number | null;
  failOnStale: boolean;
}

export const CONFIG_FILENAME = '.todoharvestrc.json';

export const DEFAULT_CONFIG: HarvestConfig = {
  tags: ['TODO', 'FIXME', 'HACK', 'XXX'],
  include: ['**/*'],
  exclude: ['node_modules', 'dist', '.git'],
  staleDays: 90,
  format: 'markdown',
  groupBy: 'tag',
  color: 'auto',
  maxCount: null,
  failOnStale: false,
};

const OUTPUT_FORMATS: readonly OutputFormat[] = ['markdown', 'json', 'table'];
const GROUP_BY_VALUES: readonly GroupBy[] = ['tag', 'file', 'author', 'priority'];
const COLOR_MODES: readonly ColorMode[] = ['auto', 'always', 'never'];

export class ConfigError extends Error {
  constructor(message: string) {
    super(`Invalid ${CONFIG_FILENAME}: ${message}`);
    this.name = 'ConfigError';
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], key: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ConfigError(`"${key}" must be one of ${allowed.join(', ')}`);
  }
  return value as T;
}

export function validateConfig(raw: unknown): Partial<HarvestConfig> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ConfigError('expected a JSON object');
  }

  const input = raw as Record<string, unknown>;
  const result: Partial<HarvestConfig> = {};

  for (const key of ['tags', 'include', 'exclude'] as const) {
    if (input[key] !== undefined) {
      if (!isStringArray(input[key])) {
        throw new ConfigError(`"${key}" must be an array of strings`);
      }
      result[key] = input[key] as string[];
    }
  }

  if (result.tags) {
    result.tags = result.tags.map((t) => t.trim().toUpperCase()).filter(Boolean);
    if (result.tags.length === 0) {
      throw new ConfigError('"tags" must contain at least one tag');
    }
  }

  if (input.staleDays !== undefined) {
    if (typeof input.staleDays !== 'number' || !Number.isFinite(input.staleDays) || input.staleDays < 0) {
      throw new ConfigError('"staleDays" must be a non-negative number');
    }
    result.staleDays = input.staleDays;
  }

  if (input.format !== undefined) {
    result.format = oneOf(input.format, OUTPUT_FORMATS, 'format');
  }

  if (input.groupBy !== undefined) {
    result.groupBy = oneOf(input.groupBy, GROUP_BY_VALUES, 'groupBy');
  }

  if (input.color !== undefined) {
    result.color = oneOf(input.color, COLOR_MODES, 'color');
  }

  if (input.maxCount !== undefined) {
    if (
      input.maxCount !== null &&
      (typeof input.maxCount !== 'number' || !Number.isInteger(input.maxCount) || input.maxCount < 0)
    ) {
      throw new ConfigError('"maxCount" must be a non-negative integer or null');
    }
    result.maxCount = input.maxCount as number | null;
  }

  if (input.failOnStale !== undefined) {
    if (typeof input.failOnStale !== 'boolean') {
      throw new ConfigError('"failOnStale" must be a boolean');
    }
    result.failOnStale = input.failOnStale;
  }

  return result;
}

export function loadConfig(cwd: string = process.cwd(), overrides: Partial<HarvestConfig> = {}): HarvestConfig {
  const path = join(resolve(cwd), CONFIG_FILENAME);
  let fileConfig: Partial<HarvestConfig> = {};

  if (existsSync(path)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(path, 'utf8'));
    } catch (err) {
      throw new ConfigError(`could not parse JSON (${(err as Error).message})`);
    }
    fileConfig = validateConfig(parsed);
  }

  const defined = Object.fromEntries(
    Object.entries(overrides).filter(([, v]) => v !== undefined),
  ) as Partial<HarvestConfig>;

  return { ...DEFAULT_CONFIG, ...fileConfig, ...defined };
}

export function shouldUseColor(mode: ColorMode, stream: NodeJS.WriteStream = process.stdout): boolean {
  if (mode === 'always') return true;
  if (mode === 'never') return false;
  if (process.env.NO_COLOR !== undefined) return false;
  if (process.env.FORCE_COLOR !== undefined && process.env.FORCE_COLOR !== '0') return true;
  return Boolean(stream.isTTY);
}

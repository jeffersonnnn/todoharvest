import type { Formatter } from './types';
import { markdownFormatter } from './markdown';
import { jsonFormatter } from './json';

export * from './types';
export { markdownFormatter } from './markdown';
export { jsonFormatter, buildJsonReport, summarize } from './json';

const registry: Record<string, Formatter> = {
  markdown: markdownFormatter,
  md: markdownFormatter,
  json: jsonFormatter,
};

export function listFormats(): string[] {
  return Array.from(new Set(Object.values(registry).map((f) => f.name)));
}

export function getFormatter(name: string): Formatter {
  const formatter = registry[name.toLowerCase()];
  if (!formatter) {
    throw new Error(
      `Unknown output format "${name}". Available formats: ${listFormats().join(', ')}`,
    );
  }
  return formatter;
}

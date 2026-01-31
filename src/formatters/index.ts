import type { Formatter } from './types';
import { markdownFormatter } from './markdown';

export type { Formatter, FormatOptions } from './types';
export { groupItems, compareItems } from './group';
export { markdownFormatter } from './markdown';

const registry = new Map<string, Formatter>();

export function registerFormatter(formatter: Formatter): void {
  registry.set(formatter.name, formatter);
}

export function getFormatter(name: string): Formatter {
  const formatter = registry.get(name.toLowerCase());
  if (!formatter) {
    const available = listFormatters().join(', ');
    throw new Error(`Unknown output format "${name}". Available formats: ${available}`);
  }
  return formatter;
}

export function listFormatters(): string[] {
  return Array.from(registry.keys()).sort();
}

registerFormatter(markdownFormatter);
registry.set('md', markdownFormatter);

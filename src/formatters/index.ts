import type { Formatter } from './types';
import { formatMarkdown } from './markdown';
import { formatJson } from './json';
import { formatTable } from './table';

export type OutputFormat = 'markdown' | 'json' | 'table';

const formatters: Record<OutputFormat, Formatter> = {
  markdown: formatMarkdown,
  json: formatJson,
  table: formatTable,
};

export const OUTPUT_FORMATS = Object.keys(formatters) as OutputFormat[];

export function isOutputFormat(value: string): value is OutputFormat {
  return (OUTPUT_FORMATS as string[]).includes(value);
}

export function getFormatter(format: string): Formatter {
  if (!isOutputFormat(format)) {
    throw new Error(`Unknown output format "${format}". Expected one of: ${OUTPUT_FORMATS.join(', ')}`);
  }
  return formatters[format];
}

export { formatMarkdown, formatJson, formatTable };
export type { Formatter, FormatOptions } from './types';

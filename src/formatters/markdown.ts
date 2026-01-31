import type { TodoItem } from '../types';
import type { Formatter, FormatOptions } from './types';
import { groupItems } from './group';

const MARKDOWN_SPECIAL = /([\\`*_[\]<>|])/g;

export function escapeMarkdown(text: string): string {
  return text.replace(MARKDOWN_SPECIAL, '\\$1');
}

function formatDate(date: Date | string | undefined): string | undefined {
  if (!date) return undefined;
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

function formatItem(item: TodoItem, options: FormatOptions): string {
  const parts: string[] = [];
  const text = item.text.trim() || '(no description)';

  parts.push(`- [ ] **${item.tag.toUpperCase()}** ${escapeMarkdown(text)}`);

  const meta: string[] = [];
  if (options.groupBy !== 'file') {
    meta.push(`\`${item.file}:${item.line}\``);
  } else {
    meta.push(`L${item.line}`);
  }

  if (item.blame) {
    const date = formatDate(item.blame.date);
    const author = options.groupBy === 'author' ? undefined : `@${escapeMarkdown(item.blame.author)}`;
    const blameInfo = [author, date].filter(Boolean).join(', ');
    if (blameInfo) meta.push(blameInfo);
  }

  if (options.groupBy !== 'priority') {
    meta.push(`_${item.priority}_`);
  }

  if (item.stale) {
    meta.push('⚠️ stale');
  }

  return `${parts.join('')} — ${meta.join(' · ')}`;
}

function groupHeading(key: string, options: FormatOptions): string {
  switch (options.groupBy) {
    case 'file':
      return `\`${key}\``;
    case 'priority':
      return `${key.charAt(0).toUpperCase()}${key.slice(1)} priority`;
    default:
      return escapeMarkdown(key);
  }
}

export const markdownFormatter: Formatter = {
  name: 'markdown',
  format(items: TodoItem[], options: FormatOptions): string {
    const lines: string[] = ['# TODO Harvest', ''];

    if (items.length === 0) {
      lines.push('_No TODOs found. Nice work!_', '');
      return lines.join('\n');
    }

    const staleCount = items.filter((item) => item.stale).length;
    const summary = [`${items.length} item${items.length === 1 ? '' : 's'}`];
    if (staleCount > 0) {
      summary.push(`${staleCount} stale`);
    }
    lines.push(`_${summary.join(', ')}_`, '');

    for (const group of groupItems(items, options.groupBy)) {
      lines.push(`## ${groupHeading(group.key, options)} (${group.items.length})`, '');
      for (const item of group.items) {
        lines.push(formatItem(item, options));
      }
      lines.push('');
    }

    return lines.join('\n');
  },
};

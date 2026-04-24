import { loadConfig } from './config';
import { scanFiles } from './scanner';
import { enrichWithBlame } from './blame';
import { assignPriorities } from './priority';
import type { TodoItem } from './types';
import type { CliOptions } from './args';

export interface HarvestResult {
  root: string;
  items: TodoItem[];
  scannedAt: Date;
  durationMs: number;
}

/**
 * Runs the full harvesting pipeline:
 *   1. resolve configuration (rc file + CLI overrides)
 *   2. scan the tree for tagged comments
 *   3. enrich each entry with git blame data (optional)
 *   4. infer priority from tag type and age
 *
 * The result is sorted by priority (highest first), then by file and line so
 * output stays deterministic between runs.
 */
export async function harvest(options: CliOptions): Promise<HarvestResult> {
  const started = Date.now();
  const root = options.root ?? process.cwd();
  const config = await loadConfig(root, options);

  let items = await scanFiles(root, config);

  if (!options.noBlame) {
    items = await enrichWithBlame(items, root);
  }

  items = assignPriorities(items, config);
  items.sort(compareItems);

  return {
    root,
    items,
    scannedAt: new Date(),
    durationMs: Date.now() - started,
  };
}

function compareItems(a: TodoItem, b: TodoItem): number {
  const byPriority = (b.priority ?? 0) - (a.priority ?? 0);
  if (byPriority !== 0) return byPriority;
  const byFile = a.file.localeCompare(b.file);
  if (byFile !== 0) return byFile;
  return a.line - b.line;
}

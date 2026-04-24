#!/usr/bin/env node
import { writeFile } from 'fs/promises';
import { parseArgs } from './args';
import { harvest } from './harvest';
import { getFormatter } from './formatters';
import { evaluateCiChecks } from './ci';

async function main(argv: string[]): Promise<number> {
  const options = parseArgs(argv);

  if (options.help) {
    printHelp();
    return 0;
  }

  const result = await harvest(options);
  const formatter = getFormatter(options.format ?? 'table');
  const output = formatter.format(result.items, {
    root: result.root,
    generatedAt: result.scannedAt,
    staleDays: options.staleDays,
  });

  if (options.output) {
    await writeFile(options.output, output, 'utf8');
    process.stderr.write(
      `todoharvest: wrote ${result.items.length} item(s) to ${options.output} in ${result.durationMs}ms\n`,
    );
  } else {
    process.stdout.write(output.endsWith('\n') ? output : output + '\n');
  }

  const ci = evaluateCiChecks(result.items, options);
  if (!ci.ok) {
    for (const failure of ci.failures) {
      process.stderr.write(`todoharvest: ${failure}\n`);
    }
    return 1;
  }

  return 0;
}

function printHelp(): void {
  const lines = [
    'Usage: todoharvest [root] [options]',
    '',
    'Options:',
    '  -f, --format <markdown|json|table>  Output format (default: table)',
    '  -o, --output <file>                 Write output to a file instead of stdout',
    '  -t, --tags <list>                   Comma-separated tags to search for',
    '      --stale-days <n>                Age in days after which an item is stale',
    '      --no-blame                      Skip git blame enrichment',
    '      --max-count <n>                 Exit non-zero if more than n items found',
    '      --fail-on-stale                 Exit non-zero if any item is stale',
    '  -h, --help                          Show this help',
  ];
  process.stdout.write(lines.join('\n') + '\n');
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`todoharvest: ${message}\n`);
    process.exitCode = 2;
  });

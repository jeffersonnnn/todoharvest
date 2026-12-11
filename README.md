# todoharvest

> Harvest TODO/FIXME comments from your codebase into a prioritized, git-blamed checklist.

`todoharvest` walks your repository, finds tagged comments (`TODO`, `FIXME`, `HACK`, `XXX`, or your own), enriches each one with `git blame` data, and prints them as a grouped markdown checklist, JSON, or a colored terminal table. Tag type and age determine each item's priority.

## Features

- **Fast recursive scanning** that respects `.gitignore` and skips binary files.
- **Configurable tags.** Use the defaults or define your own.
- **Git blame enrichment.** Each entry includes its author and commit date. Items older than a threshold are flagged as stale.
- **Three output formats:** `markdown`, `json`, and `table`.
- **Priority inference** from tag weight and age. See [docs/priority.md](docs/priority.md).
- **CI-friendly limits** with `--max-count` and `--fail-on-stale`.

## Installation

```sh
npm install --save-dev todoharvest
# or run it without installing
npx todoharvest
```

Requires Node.js 18 or newer. Blame enrichment needs `git` on your `PATH`.

## Quick start

```sh
# Colored table in the terminal (default when stdout is a TTY)
npx todoharvest

# Markdown checklist written to a file
npx todoharvest --format markdown --output TODO.md

# JSON for further processing
npx todoharvest --format json | jq '.items | length'
```

Example markdown output:

```md
## High priority

- [ ] **FIXME** `src/scanner.ts:42` — handle symlink loops _(alice, 214 days ago, stale)_

## Medium priority

- [ ] **TODO** `src/cli.ts:88` — support --since flag _(bob, 12 days ago)_
```

## Options

| Flag | Description | Default |
| --- | --- | --- |
| `-f, --format <fmt>` | `markdown`, `json`, or `table` | `table` (TTY) / `markdown` |
| `-o, --output <file>` | Write output to a file instead of stdout | — |
| `-t, --tags <list>` | Comma-separated tags to match | `TODO,FIXME,HACK,XXX` |
| `--stale-days <n>` | Age in days after which an item is stale | `90` |
| `--no-blame` | Skip git blame enrichment (faster) | — |
| `--max-count <n>` | Exit non-zero if more than `n` items are found | — |
| `--fail-on-stale` | Exit non-zero if any stale item is found | `false` |
| `--cwd <dir>` | Directory to scan | `.` |
| `-c, --config <file>` | Path to a config file | `.todoharvestrc.json` |
| `-h, --help` | Show help | — |
| `-v, --version` | Show version | — |

## Configuration

Put a `.todoharvestrc.json` in your project root. CLI flags override values from this file.

```json
{
  "tags": ["TODO", "FIXME", "HACK", "XXX"],
  "staleDays": 90,
  "exclude": ["dist/**", "**/*.min.js"],
  "format": "markdown"
}
```

See [docs/configuration.md](docs/configuration.md) for every option.

## Using in CI

```yaml
- name: Check TODO budget
  run: npx todoharvest --max-count 50 --fail-on-stale --format markdown
```

| Exit code | Meaning |
| --- | --- |
| `0` | Success. All limits satisfied. |
| `1` | A limit (`--max-count` or `--fail-on-stale`) was exceeded. |
| `2` | Invalid arguments or configuration. |

More recipes are in [docs/ci.md](docs/ci.md).

## Documentation

- [Configuration](docs/configuration.md)
- [Output formats](docs/output-formats.md)
- [Priority rules](docs/priority.md)
- [Git blame enrichment](docs/blame.md)
- [CI integration](docs/ci.md)

## License

MIT

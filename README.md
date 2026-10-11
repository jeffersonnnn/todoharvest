# todoharvest

A CLI that scans a codebase for `TODO` / `FIXME` comments and exports them as a prioritized, git-blamed markdown checklist.

## Features

- Recursively scans files for configurable tags (`TODO`, `FIXME`, `HACK`, `XXX`) while respecting `.gitignore`
- Enriches each entry with author and commit date via `git blame` and flags stale items older than a threshold
- Outputs a grouped markdown checklist, JSON, or a colored terminal table with priority inferred from tag type and age
- CI-friendly `--max-count` and `--fail-on-stale` flags that exit non-zero when limits are exceeded

## Installation

```sh
npm install --save-dev todoharvest
```

Or run it once without installing:

```sh
npx todoharvest
```

## Quick start

```sh
# Print a colored table of every TODO in the current directory
todoharvest

# Write a markdown checklist grouped by file
todoharvest --format markdown > TODO.md

# Machine-readable output
todoharvest --format json

# Fail CI if there are more than 50 items or anything older than 60 days
todoharvest --max-count 50 --stale-days 60 --fail-on-stale
```

## Common options

| Option              | Description                                          |
| ------------------- | ---------------------------------------------------- |
| `--format <fmt>`    | `table` (default), `markdown`, or `json`             |
| `--tags <list>`     | Comma-separated tags to search for                   |
| `--stale-days <n>`  | Age in days after which an item is stale (default 90) |
| `--no-blame`        | Skip `git blame` enrichment                          |
| `--max-count <n>`   | Exit non-zero if more than `n` items are found       |
| `--fail-on-stale`   | Exit non-zero if any item is stale                   |

Run `todoharvest --help` for the full list.

## Configuration

Place a `.todoharvestrc.json` in your project root:

```json
{
  "tags": ["TODO", "FIXME", "HACK", "XXX"],
  "staleDays": 90,
  "exclude": ["dist/**", "vendor/**"]
}
```

Command line flags override values from the config file.

## Documentation

- [Configuration](docs/configuration.md) — every config key and its default
- [Output formats](docs/output-formats.md) — markdown, JSON, and table output
- [Priority](docs/priority.md) — how tags and age map to priority levels
- [Git blame and staleness](docs/blame.md) — authorship data, the stale threshold, and shallow clones
- [CI usage](docs/ci.md) — exit codes and pipeline examples

## License

MIT

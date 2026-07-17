# todoharvest

A CLI that scans a codebase for `TODO`/`FIXME` comments and exports them as a prioritized, git-blamed checklist.

```
$ todoharvest --format table
 PRIORITY  TAG    FILE                     LINE  AUTHOR        AGE   TEXT
 high      FIXME  src/blame.ts             42    Jane Doe      212d  handle renamed files
 medium    HACK   src/scanner.ts           87    Sam Lee       14d   avoid double-reading symlinks
 low       TODO   src/formatters/table.ts  19    Jane Doe      3d    support custom column widths
```

## Features

- Recursively scans files for configurable tags (`TODO`, `FIXME`, `HACK`, `XXX`) while respecting `.gitignore`.
- Enriches each entry with the author and commit date from `git blame`, and flags items older than a configurable threshold as **stale**.
- Outputs a grouped markdown checklist, JSON, or a colored terminal table.
- Infers priority from tag type and age.
- CI-friendly `--max-count` and `--fail-on-stale` flags that exit non-zero when limits are exceeded.

## Installation

```sh
npm install --save-dev todoharvest
# or run it once without installing
npx todoharvest
```

Requires Node.js 18 or newer. Git must be on your `PATH` for blame information; outside a git repository todoharvest still scans files but omits author and date.

## Usage

```sh
todoharvest [paths...] [options]
```

If no paths are given, the current working directory is scanned.

### Examples

```sh
# Write a markdown checklist grouped by file
todoharvest --format markdown --output TODO.md

# Only look for FIXME and HACK in src/
todoharvest src --tags FIXME,HACK

# Machine-readable output for other tools
todoharvest --format json > todos.json

# Group the markdown checklist by author instead of file
todoharvest --format markdown --group-by author
```

### Options

| Flag | Default | Description |
| --- | --- | --- |
| `-f, --format <type>` | `table` | Output format: `markdown`, `json`, or `table`. |
| `-o, --output <file>` | stdout | Write output to a file instead of stdout. |
| `-t, --tags <list>` | `TODO,FIXME,HACK,XXX` | Comma-separated list of tags to search for. |
| `-g, --group-by <key>` | `file` | Grouping for markdown output: `file`, `tag`, `author`, or `priority`. |
| `--stale-days <n>` | `90` | Age in days after which an item is considered stale. |
| `--no-blame` | | Skip `git blame` enrichment (faster on huge repos). |
| `--exclude <glob>` | | Additional glob to ignore. May be repeated. |
| `--max-count <n>` | | Exit with code 1 if more than `n` items are found. |
| `--fail-on-stale` | `false` | Exit with code 1 if any stale item is found. |
| `-c, --config <file>` | `.todoharvestrc.json` | Path to a config file. |
| `--no-color` | | Disable colored table output. Also honors `NO_COLOR`. |
| `-h, --help` | | Show help. |
| `-v, --version` | | Show version. |

Command-line flags always override values from the config file.

## Priority

Each item gets a base priority from its tag:

| Tag | Base priority |
| --- | --- |
| `FIXME` | high |
| `XXX` | medium |
| `HACK` | medium |
| `TODO` | low |

Stale items are bumped up one level (capped at `high`). Custom tags default to `low` unless configured otherwise; see [docs/configuration.md](docs/configuration.md).

## Configuration

todoharvest looks for a `.todoharvestrc.json` in the current directory. A minimal example:

```json
{
  "tags": ["TODO", "FIXME", "HACK"],
  "staleDays": 60,
  "exclude": ["**/vendor/**", "**/*.min.js"],
  "format": "markdown"
}
```

The full list of options is documented in [docs/configuration.md](docs/configuration.md).

## Using in CI

The `--max-count` and `--fail-on-stale` flags make todoharvest useful as a quality gate:

```yaml
# .github/workflows/todos.yml
name: todos
on: [pull_request]
jobs:
  harvest:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # full history is needed for accurate blame dates
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npx todoharvest --max-count 50 --fail-on-stale --stale-days 180
```

Note that shallow clones produce inaccurate blame dates; use `fetch-depth: 0` or pass `--no-blame` and rely on `--max-count` only.

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Scan completed and no limits were exceeded. |
| `1` | `--max-count` or `--fail-on-stale` limit exceeded. |
| `2` | Invalid arguments or configuration. |

## Development

```sh
npm install
npm run build
node dist/cli.js --help
```

## License

MIT

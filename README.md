# todoharvest

A CLI that scans a codebase for TODO/FIXME comments and exports them as a prioritized, git-blamed markdown checklist.

## Features

- Recursively scans files for configurable tags (`TODO`, `FIXME`, `HACK`, `XXX`) while respecting `.gitignore`.
- Adds the author and commit date to each entry via `git blame`, and flags stale items older than a threshold.
- Outputs a grouped markdown checklist, JSON, or a colored terminal table.
- Infers priority from tag type and age.
- Provides CI-friendly `--max-count` and `--fail-on-stale` flags that exit non-zero when limits are exceeded.

## Installation

```sh
npm install --save-dev todoharvest
```

Or run it without installing:

```sh
npx todoharvest
```

## Usage

```sh
todoharvest [path] [options]
```

`path` defaults to the current working directory.

### Options

| Option | Description | Default |
| --- | --- | --- |
| `--format <fmt>` | Output format: `markdown`, `json`, or `table`. | `table` |
| `--output <file>` | Write the report to a file instead of stdout. | stdout |
| `--tags <list>` | Comma-separated tags to match. | `TODO,FIXME,HACK,XXX` |
| `--group-by <key>` | Group entries by `file`, `tag`, `author`, or `priority`. | `priority` |
| `--stale-days <n>` | Age in days after which an entry is considered stale. | `90` |
| `--no-blame` | Skip `git blame` enrichment for faster scans. | |
| `--max-count <n>` | Exit with code 1 if more than `n` entries are found. | |
| `--fail-on-stale` | Exit with code 1 if any entry is stale. | |
| `--config <file>` | Path to a config file. | `.todoharvestrc.json` |
| `--help` | Show help. | |

### Examples

Generate a markdown checklist grouped by file:

```sh
todoharvest --format markdown --group-by file --output TODO.md
```

List only FIXME and HACK comments in the terminal:

```sh
todoharvest src --tags FIXME,HACK
```

Export JSON for further processing:

```sh
todoharvest --format json | jq '.entries[] | select(.stale)'
```

## Priority

Priority is inferred from the tag and the entry's age:

- **high**: `FIXME` and `XXX`, plus any stale entry.
- **medium**: `HACK`.
- **low**: `TODO`.

You can override tag weights in the config file.

## Configuration

todoharvest reads `.todoharvestrc.json` from the scan root. Command-line flags take precedence over config values. See [docs/configuration.md](docs/configuration.md) for all available keys.

## CI

Use `--max-count` and `--fail-on-stale` to fail a build when TODO debt grows too large or too old:

```sh
npx todoharvest --max-count 50 --fail-on-stale
```

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | No limits exceeded. |
| `1` | `--max-count` or `--fail-on-stale` limit exceeded. |
| `2` | Invalid arguments or a runtime error. |

Make sure your CI checkout includes full git history. Shallow clones break blame-based stale detection.

See [docs/ci.md](docs/ci.md) for this caveat and for pipeline examples (GitHub Actions and GitLab CI).

## Development

```sh
npm install
npm run build
node dist/cli.js --help
```

## License

MIT

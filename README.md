# todoharvest

Scan a codebase for `TODO`/`FIXME` comments and export them as a prioritized, git-blamed checklist.

- Recursively scans files for configurable tags (`TODO`, `FIXME`, `HACK`, `XXX`) while respecting `.gitignore`
- Enriches each entry with author and commit date via `git blame` and flags stale items
- Outputs a grouped markdown checklist, JSON, or a colored terminal table
- CI-friendly `--max-count` and `--fail-on-stale` flags

## Install

```sh
npm install --save-dev todoharvest
# or run once
npx todoharvest
```

Requires Node.js 18+ and `git` on your `PATH` for blame information.

## Usage

```sh
# Print a markdown checklist for the current directory
todoharvest

# Scan a specific folder and write the result to a file
todoharvest src --output TODO.md

# Colored table grouped by author
todoharvest --format table --group-by author

# Fail CI if there are more than 50 items or anything older than 180 days
todoharvest --max-count 50 --fail-on-stale --stale-days 180
```

Run `todoharvest --help` for the full list of flags.

## Configuration

Options can be set in a `.todoharvestrc.json` at the project root. Command-line flags always take precedence.

```json
{
  "tags": ["TODO", "FIXME", "HACK", "XXX"],
  "staleDays": 90,
  "ignore": ["dist/**", "**/*.min.js"]
}
```

## Documentation

- [Configuration](docs/configuration.md) - every option in `.todoharvestrc.json`
- [Output formats](docs/output-formats.md) - markdown, JSON and table output, grouping, JSON schema
- [Priority rules](docs/priority.md) - how tag type and age determine priority
- [Using in CI](docs/ci.md) - exit codes, `--max-count` and `--fail-on-stale`

## License

MIT

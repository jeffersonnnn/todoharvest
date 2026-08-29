# Using todoharvest in CI

todoharvest is designed to run in continuous integration so that TODO debt stays visible and bounded. Two flags control whether a run fails the build:

| Flag | Description |
| --- | --- |
| `--max-count <n>` | Exit non-zero if more than `n` matching comments are found. |
| `--fail-on-stale` | Exit non-zero if any comment is older than the stale threshold. |

The stale threshold defaults to 90 days. You can change it with `--stale-days <n>` or the `staleDays` key in `.todoharvestrc.json`. See [configuration.md](./configuration.md) for details.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Scan completed and no limits were exceeded. |
| `1` | A CI limit was exceeded (`--max-count` or `--fail-on-stale`). |
| `2` | Invalid arguments, unreadable config, or another runtime error. |

The report is always written before todoharvest exits, including when a limit is exceeded. The failing build still produces a useful artifact.

## Git history requirements

Author and date enrichment uses `git blame`. Many CI providers check out a shallow clone by default. In a shallow clone, every line is attributed to the most recent commit, so stale detection stops working.

Fetch the full history so blame data is accurate. On GitHub Actions:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
```

If todoharvest runs outside a git repository, blame enrichment is skipped. In that case `--fail-on-stale` has no effect.

## GitHub Actions example

```yaml
name: todo-check

on:
  pull_request:
  push:
    branches: [main]

jobs:
  todoharvest:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npx todoharvest --format markdown --output TODO.md --max-count 50 --fail-on-stale
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: todo-report
          path: TODO.md
```

The `if: always()` condition uploads the report even when the check fails.

## GitLab CI example

```yaml
todoharvest:
  image: node:20
  variables:
    GIT_DEPTH: 0
  script:
    - npx todoharvest --format json --output todos.json --max-count 50 --fail-on-stale
  artifacts:
    when: always
    paths:
      - todos.json
```

## Tips

- Use `--format json` when another tool consumes the output. Use `--format markdown` when people will read the report.
- Start with a generous `--max-count` set slightly above your current total. Lower it over time to ratchet debt down.
- Use `--fail-on-stale` on its own to allow new TODOs while making sure old ones get resolved.
- The colored `table` format detects non-TTY output and falls back to plain text. It is safe to use in CI logs.

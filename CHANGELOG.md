# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0]

### Added

- Recursive file scanner that respects `.gitignore` and skips binary files.
- Configurable comment tags. The defaults are `TODO`, `FIXME`, `HACK`, and `XXX`.
- `git blame` enrichment that adds the author and commit date to each item.
- Stale detection with a configurable `staleDays` threshold.
- Priority inference based on tag weight and item age.
- Output formatters:
  - Grouped `markdown` checklist
  - Structured `json`
  - Colored terminal `table`
- Config file support through `.todoharvestrc.json`. CLI flags take precedence.
- CI flags `--max-count` and `--fail-on-stale`, with documented exit codes.
- Documentation for configuration, output formats, priority, blame, and CI usage.

[1.0.0]: https://github.com/todoharvest/todoharvest/releases/tag/v1.0.0

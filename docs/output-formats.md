# Output formats

todoharvest renders harvested items in one of three formats, selected with `--format` (alias `-f`):

| Format     | Best for                                     |
| ---------- | -------------------------------------------- |
| `markdown` | Committing a checklist, pasting into issues  |
| `json`     | Feeding other tools, dashboards, CI scripts  |
| `table`    | Quick inspection in a terminal               |

The default format is `markdown`. Any format can be written to a file with `--output <path>`; otherwise it is printed to stdout.

```sh
todoharvest --format markdown --output TODO.md
todoharvest --format json > todos.json
todoharvest --format table
```

## Grouping

The markdown and table formatters group items. Use `--group-by` to choose the key:

- `priority` (default) - `high`, `medium`, `low`, in that order
- `tag` - one section per configured tag
- `file` - one section per source file, sorted by path
- `author` - one section per git blame author; uncommitted lines go under `Not committed yet`

Within a group, items are sorted by priority, then by age (oldest first), then by file and line.

The JSON formatter ignores `--group-by` and always emits a flat array so consumers can group however they like.

## Markdown

Each item becomes an unchecked task list entry linking back to its source location:

```md
## High priority (2)

- [ ] **FIXME** Handle EPIPE when stdout is closed - [src/cli.ts:42](src/cli.ts#L42) - _jane, 2023-01-14_ (stale)
- [ ] **FIXME** Off-by-one in column calculation - [src/matcher.ts:88](src/matcher.ts#L88) - _sam, 2024-05-02_
```

Stale items are suffixed with `(stale)`. If blame information is unavailable (for example outside a git repository or with `--no-blame`), the author/date suffix is omitted.

A summary line with total and stale counts is written at the top of the document.

## JSON

The JSON output is an object with a summary and a flat list of items:

```json
{
  "generatedAt": "2024-06-01T12:00:00.000Z",
  "summary": { "total": 2, "stale": 1, "byTag": { "FIXME": 2 } },
  "items": [
    {
      "tag": "FIXME",
      "text": "Handle EPIPE when stdout is closed",
      "file": "src/cli.ts",
      "line": 42,
      "column": 5,
      "priority": "high",
      "stale": true,
      "blame": {
        "author": "jane",
        "email": "jane@example.com",
        "commit": "3f1c2a9",
        "date": "2023-01-14T09:31:00.000Z"
      }
    }
  ]
}
```

`blame` is `null` when blame information could not be resolved. Dates are always ISO 8601 in UTC. Paths are relative to the scan root and use forward slashes on every platform.

The shape of `items` is considered stable; new fields may be added, but existing fields will not be renamed or removed without a major version bump.

## Table

The table formatter prints aligned, colored columns:

```
PRIORITY  TAG    LOCATION           AUTHOR  AGE   TEXT
high      FIXME  src/cli.ts:42      jane    503d  Handle EPIPE when stdout is closed
medium    HACK   src/blame.ts:17    sam     12d   Shell out until libgit2 bindings work
```

Colors indicate priority (red for high, yellow for medium, dim for low) and stale rows are marked with `!` next to the age. Long text is truncated to fit the terminal width.

Color is disabled automatically when stdout is not a TTY, when `NO_COLOR` is set, or when `--no-color` is passed. `FORCE_COLOR=1` forces it on.

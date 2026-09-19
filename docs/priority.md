# How priority is inferred

Every harvested item gets a priority of `high`, `medium` or `low`. Priority is derived from two signals: the tag type and the age of the line as reported by git blame.

## 1. Base priority from the tag

| Tag     | Base priority |
| ------- | ------------- |
| `FIXME` | high          |
| `XXX`   | medium        |
| `HACK`  | medium        |
| `TODO`  | low           |

Custom tags added through configuration default to `low` unless a priority is given explicitly:

```json
{
  "tags": ["TODO", "FIXME", "HACK", "XXX", "PERF"],
  "tagPriority": { "PERF": "medium" }
}
```

See [configuration.md](configuration.md) for all options.

## 2. Age bump for stale items

An item is **stale** when its blame date is older than `staleDays` (default `90`, override with `--stale-days`). Stale items are bumped up one level:

- `low` -> `medium`
- `medium` -> `high`
- `high` stays `high`

Items without blame information (untracked files, uncommitted lines, `--no-blame`) are never considered stale and keep their base priority.

## Examples

| Tag     | Age      | Stale? | Priority |
| ------- | -------- | ------ | -------- |
| `TODO`  | 10 days  | no     | low      |
| `TODO`  | 200 days | yes    | medium   |
| `HACK`  | 120 days | yes    | high     |
| `FIXME` | 3 days   | no     | high     |

## Why not more levels?

Three levels map cleanly onto checklist sections and terminal colors, and keep the output easy to scan. If you need finer ordering, use the JSON output and sort on `blame.date` yourself.

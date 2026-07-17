# Configuration

todoharvest reads options from a JSON config file. By default it looks for `.todoharvestrc.json` in the current working directory; use `--config <file>` to point elsewhere. Any option set on the command line takes precedence over the config file.

## Options

### `tags`

- Type: `string[]`
- Default: `["TODO", "FIXME", "HACK", "XXX"]`

Tags to search for. Matching is case-sensitive and requires the tag to be followed by `:`, `(`, or whitespace, so `TODO: fix` and `TODO(jane) fix` match but `TODOS` does not.

### `priorities`

- Type: `Record<string, "high" | "medium" | "low">`
- Default: `{ "FIXME": "high", "XXX": "medium", "HACK": "medium", "TODO": "low" }`

Base priority for each tag. Entries here are merged with the defaults, so you only need to list tags you want to change or add.

```json
{
  "tags": ["TODO", "FIXME", "SECURITY"],
  "priorities": { "SECURITY": "high" }
}
```

### `staleDays`

- Type: `number`
- Default: `90`

Items whose blamed commit is older than this many days are marked stale and bumped up one priority level.

### `exclude`

- Type: `string[]`
- Default: `[]`

Extra glob patterns to skip, in addition to everything matched by `.gitignore`. `node_modules` and `.git` are always ignored.

### `format`

- Type: `"markdown" | "json" | "table"`
- Default: `"table"`

Default output format.

### `groupBy`

- Type: `"file" | "tag" | "author" | "priority"`
- Default: `"file"`

How markdown output is grouped into sections.

### `blame`

- Type: `boolean`
- Default: `true`

Set to `false` to skip `git blame` enrichment. Equivalent to `--no-blame`.

### `maxCount`

- Type: `number`
- Default: unset

Fail (exit code 1) when more than this many items are found.

### `failOnStale`

- Type: `boolean`
- Default: `false`

Fail (exit code 1) when any stale item is found.

## Full example

```json
{
  "tags": ["TODO", "FIXME", "HACK", "XXX", "SECURITY"],
  "priorities": { "SECURITY": "high", "HACK": "low" },
  "staleDays": 120,
  "exclude": ["**/vendor/**", "**/*.min.js", "fixtures/**"],
  "format": "markdown",
  "groupBy": "priority",
  "blame": true,
  "maxCount": 100,
  "failOnStale": false
}
```

Unknown keys cause todoharvest to exit with code 2 so that typos are caught early.

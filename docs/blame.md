# Git Blame and Staleness

todoharvest attaches authorship information to every harvested comment by running `git blame` on the line where the tag was found. That data is used to show who wrote each item, to sort and group the output, and to flag items that have been sitting in the codebase for too long.

## How blame enrichment works

1. The scanner collects every match with its file path and 1-based line number.
2. Matches are grouped by file so that `git blame` runs **once per file**, not once per match.
3. Each file is blamed with `git blame --line-porcelain`. The porcelain output is parsed into a map of line number to `{ author, email, commit, date }`.
4. Each match is joined against that map and its `blame` field is filled in.

Because blame runs per file, harvesting a large repository with many TODOs in a few files is cheap. Harvesting thousands of files with one TODO each costs more, since every file needs its own `git blame` call.

### Fields added to each entry

| Field          | Description                                         |
| -------------- | --------------------------------------------------- |
| `author`       | Author name from the commit that last touched the line |
| `authorEmail`  | Author email, used for grouping with `--group-by author` |
| `commit`       | Short commit SHA                                    |
| `date`         | Author date as an ISO 8601 string                   |
| `ageDays`      | Whole days between `date` and the time of the run   |
| `stale`        | `true` when `ageDays` is greater than or equal to the stale threshold |

In JSON output these fields live under each item's `blame` object. In markdown and table output they appear inline next to the comment text.

## Uncommitted and untracked lines

Lines that have not been committed yet have no meaningful author. git reports them with the all-zero SHA and the author `Not Committed Yet`. todoharvest detects this and:

- sets `author` to `uncommitted`
- sets `ageDays` to `0`
- never marks the item as stale

Files that git does not track at all (new files that have not been added) are skipped by blame entirely. They still show up in the output, just without blame information.

## Running outside a git repository

If the scan root is not inside a git work tree, todoharvest prints a single warning and continues without blame data. Every entry is reported with `blame: null`. In that case staleness cannot be computed, so `--fail-on-stale` has no effect, and age does not contribute to priority.

You can also turn blame off explicitly:

```sh
todoharvest --no-blame
```

This is useful for quick local scans or for very large repositories where blame time dominates the run.

## The stale threshold

An item is considered **stale** when its blame date is at least `staleDays` days old. The default is `90`.

Set it on the command line:

```sh
todoharvest --stale-days 30
```

or in `.todoharvestrc.json`:

```json
{
  "staleDays": 30
}
```

The command line value always wins over the config file.

Age is measured from the **author date** of the commit, not the commit date. Rebasing or cherry-picking a commit therefore does not make old TODOs look fresh.

### Where staleness shows up

- **Markdown**: stale items get a `(stale)` marker after the age, e.g. `- [ ] Remove legacy parser — alice, 214d (stale)`.
- **Table**: the age column is rendered in red for stale items when color is enabled.
- **JSON**: `blame.stale` is `true`.
- **Priority**: stale items are bumped one priority level. See [priority.md](./priority.md) for the full rules.
- **CI**: `--fail-on-stale` exits with a non-zero code when any stale item is found. See [ci.md](./ci.md).

## Shallow clones in CI

Many CI providers check out repositories with `--depth 1`. In a shallow clone every line appears to come from the single fetched commit, so every TODO looks brand new and nothing is ever stale.

todoharvest detects shallow clones and prints a warning like:

```
warning: repository is a shallow clone; blame dates may be inaccurate
```

To get accurate ages, fetch full history before running todoharvest. For GitHub Actions:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
```

## Troubleshooting

**Every author shows as `uncommitted`.** You are probably scanning a working tree with large uncommitted changes, or files that were reformatted locally. Commit or stash the changes and run again.

**Blame is slow.** Narrow the scan with `include`/`exclude` in your config, or run with `--no-blame` when you only need the list of comments.

**Ages look wrong after a big reformat.** A formatting commit that touched every line becomes the blamed commit for those lines. Add the formatting commit to a `.git-blame-ignore-revs` file and configure git to use it:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

todoharvest calls plain `git blame`, so it honors this setting automatically.

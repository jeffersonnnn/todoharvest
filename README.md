# todoharvest

A CLI that scans a codebase for TODO/FIXME comments and exports them as a prioritized, git-blamed markdown checklist.

## Installation

```bash
npm install
```

## Usage

```bash
npx ts-node src/index.ts
```

## Features

- Recursively scans files for configurable tags (TODO, FIXME, HACK, XXX) while respecting .gitignore
- Enriches each entry with author and commit date via git blame and flags stale items older than a threshold
- Outputs a grouped markdown checklist, JSON, or a colored terminal table with priority inferred from tag type and age
- CI-friendly --max-count and --fail-on-stale flags that exit non-zero when limits are exceeded

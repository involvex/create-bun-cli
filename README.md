# create-bun-cli

Scaffold a simple Bun CLI project (similar to `bun init`, with `src/`, lint/fmt, and a compile script).

## Install

```bash
bun add -g create-bun-cli
# or one-shot
bunx create-bun-cli <name> --author involvex
```

Link from a checkout:

```bash
bun install
bun link
```

## Usage

```bash
create-bun-cli <name> --author involvex
# or scaffold in the current folder (name = folder name)
create-bun-cli . --author involvex
```

Creates `./<name>/` (or the current directory when using `.`) with:

- package name `@<author>/<name>` (e.g. `@involvex/my-cli`)
- `src/index.ts` with `--help`, `--version`, and `--about` (reads `package.json`)
- `src/index.ts` as the entry (`main` / `module`)
- `bunfig.toml` for `bun lint` and `bun fmt`
- scripts: `start`, `dev`, `format`, `lint`, `prebuild`, `build:exe`, `changelog`, `release`
- `scripts/release.ps1` (bump, changelog, build:exe, push + tags)
- `bin` pointing at `./dist/<name>.exe` (after `bun build:exe`)
- `.gitignore`, `bun install`, `git init`, and an initial commit

## Development

```bash
bun test
bun format
bun lint
```

## Publish

```bash
npm login
npm publish
```

Requires Bun on `PATH` for the installed bin (`#!/usr/bin/env bun`).

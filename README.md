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
```

Creates `./<name>/` with:

- `src/index.ts` as the entry (`main` / `module`)
- `bunfig.toml` for `bun lint` and `bun fmt`
- scripts: `format`, `lint`, `prebuild`, `build:exe`, `start`
- `bin` pointing at `./dist/<name>.exe` (after `bun build:exe`)
- `.gitignore`, `git init`, and an initial commit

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

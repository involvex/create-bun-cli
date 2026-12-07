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
# nested parent directory
create-bun-cli my-cli --author involvex --dir ./apps
```

Creates `./<name>/` (or the current directory when using `.`) with:

- package name `@<author>/<name>` (e.g. `@involvex/my-cli`)
- `src/index.ts` with `--help`, `--version`, and `--about` (reads `package.json`)
- `src/index.ts` as the entry (`main` / `module`)
- `bunfig.toml` for `bun lint` and `bun fmt`
- scripts: `start`, `dev`, `test`, `format`, `lint`, `check`, `prebuild`, `build:exe`, `changelog`, `release`
- `scripts/release.ts` (cross-platform) plus a thin `scripts/release.ps1` wrapper
- sample `src/index.test.ts` (standard/publishable templates)
- `bin` pointing at `./dist/<name>.exe` on Windows, or `./dist/<name>` elsewhere (after `bun build:exe`)
- `.gitignore`, optional `bun install`, optional `git init -b main`, and an initial commit

### Options

| Option                         | Description                                             |
| ------------------------------ | ------------------------------------------------------- |
| `--author`, `--scope <author>` | Package author / npm scope (required unless prompted)   |
| `--dir <path>`                 | Parent directory for the project                        |
| `--description <text>`         | `package.json` description                              |
| `--license <spdx>`             | `package.json` license (also writes `LICENSE`)          |
| `--email <email>`              | Author email used for the initial git commit            |
| `--template <name>`            | `minimal`, `standard` (default), or `publishable`       |
| `--publish`                    | Alias for `--template publishable`                      |
| `--with-license`               | Add an MIT `LICENSE`                                    |
| `--with-ci`                    | Add `.github/workflows/ci.yml`                          |
| `--with-editorconfig`          | Add `.editorconfig`                                     |
| `--with-contributing`          | Add `CONTRIBUTING.md`                                   |
| `--dry-run`                    | Preview file list and `package.json` without writing    |
| `--force`, `--overwrite`       | Overwrite existing scaffold files (backs up to `*.bak`) |
| `--verbose`                    | Log each write / install / git step                     |
| `--no-install`                 | Skip `bun install`                                      |
| `--no-git`                     | Skip git init / initial commit                          |
| `--yes`                        | Never prompt; fail if required args are missing         |
| `-h`, `--help`                 | Show help                                               |
| `-v`, `--version`              | Show version                                            |
| `--about`                      | Show package name, version, and author                  |

### Templates

| Template      | Includes                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------- |
| `minimal`     | Core files only (no sample test)                                                         |
| `standard`    | Sample test + `bun test` in `prebuild`                                                   |
| `publishable` | Standard + public `publishConfig`, `files`, `prepublishOnly`, MIT license (no `private`) |

When `<name>` or `--author` is omitted on a TTY (without `--yes`), the CLI prompts interactively. The default author comes from `git config user.name` when available.

`prebuild` runs `bun check --no-script` so a user-defined `check` script cannot skip typechecking.

## Development

```bash
bun test
bun format
bun lint
bun check --no-script
bun verify
```

## Publish

```bash
npm login
npm publish
```

Requires Bun `>=1.3.0` on `PATH` for the installed bin (`#!/usr/bin/env bun`).

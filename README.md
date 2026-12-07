# create-bun-cli

Scaffold a simple Bun CLI project (similar to `bun init`, with `src/`, lint/fmt, compile scripts, and optional publish extras).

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

Requires Bun `>=1.3.0` on `PATH` (`#!/usr/bin/env bun`).

## Usage

```bash
create-bun-cli <name> --author involvex
create-bun-cli . --author involvex
create-bun-cli my-cli --author involvex --dir ./apps
create-bun-cli my-cli --author involvex --template publishable --with-ci
```

Package name is always scoped: `@<author>/<name>` (e.g. `@involvex/my-cli`).

### Generated file tree (standard template)

```text
my-cli/
├── package.json
├── bunfig.toml
├── tsconfig.json
├── .gitignore
├── README.md
├── CHANGELOG.md
├── src/
│   ├── index.ts          # --help / --version / --about
│   └── index.test.ts     # sample bun:test
└── scripts/
    ├── release.ts        # cross-platform release
    └── release.ps1       # thin Windows wrapper
```

With extras / publishable, you may also get `LICENSE`, `.editorconfig`, `CONTRIBUTING.md`, and `.github/workflows/ci.yml`.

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

When `<name>` or `--author` is omitted on a TTY (without `--yes`), the CLI prompts interactively. The default author comes from `git config user.name` when available.

### Templates / presets

| Template      | Includes                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------- |
| `minimal`     | Core files only (no sample test)                                                         |
| `standard`    | Sample test + `bun test` in `prebuild`                                                   |
| `publishable` | Standard + public `publishConfig`, `files`, `prepublishOnly`, MIT license (no `private`) |

`--with-*` flags layer on any template. `--license` also implies a `LICENSE` file (MIT text when the SPDX is MIT / default).

### Windows vs Unix binaries

Scaffolding sets `bin` and README paths from the host platform:

| Platform          | `bin` / compiled artifact |
| ----------------- | ------------------------- |
| Windows (`win32`) | `./dist/<name>.exe`       |
| macOS / Linux     | `./dist/<name>`           |

`build:exe` always compiles with `--outfile ./dist/<name>`; on Windows the toolchain emits `.exe`.

`prebuild` runs `bun check --no-script` so a user-defined `check` script cannot skip typechecking. Generated release scripts use `scripts/release.ts` on all platforms; `scripts/release.ps1` is a thin wrapper.

### Exit codes

| Code | Meaning                                                             |
| ---- | ------------------------------------------------------------------- |
| `0`  | Success (`--help` / `--version` / `--about` / scaffold / dry-run)   |
| `1`  | Usage error, validation failure, missing tools, or scaffold failure |

Unknown options print a `did you mean …?` hint when a close match exists.

### Troubleshooting

| Symptom                           | Fix                                                                                             |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| `bun was not found on PATH`       | Install Bun, or pass `--no-install` if you only want files written                              |
| `git was not found on PATH`       | Install Git, or pass `--no-git`                                                                 |
| `… is not empty`                  | Use an empty folder, pick another name, or pass `--force` (backs up colliding files to `*.bak`) |
| `Invalid name` / `Invalid author` | Use lowercase npm name segments (no leading `.`/`_`, no spaces/`/`/`\`)                         |
| `Bun … is too old`                | Upgrade to Bun `>=1.3.0`                                                                        |
| Interactive prompts in CI         | Pass `--yes` plus `--author` and `<name>`                                                       |

## Development

```bash
bun install
bun test
bun format
bun lint
bun check --no-script
bun run pack:check
bun verify
```

CI (`.github/workflows/ci.yml`) runs the same checks on push/PR to `main`.

## Release / versioning

This package follows semver. See [CHANGELOG.md](CHANGELOG.md) for release notes.

```bash
# after a clean verify
npm login
npm publish   # runs prepublishOnly → bun verify
```

Suggested flow for a release cut:

1. Update `CHANGELOG.md` and bump `package.json` `version`
2. `bun verify`
3. Commit, tag `vX.Y.Z`, push commit + tags
4. `npm publish`

## Publish

```bash
npm login
npm publish
```

`prepublishOnly` runs `bun verify` (format, lint, typecheck, tests, and `pack:check` for the `files` allowlist).

# {{pkgName}}

Simple Bun CLI scaffolded with `create-bun-cli`.

## Scripts

- `bun start` — run `src/index.ts`
- `bun dev` — run with hot reload (`bun --hot src/index.ts`)
- `{{name}} --help` / `--version` / `--about` — built-in CLI flags
- `bun test` — run tests
- `bun format` — format with `bun fmt`
- `bun lint` — lint with `bun lint`
- `bun run check` — typecheck with `bun check --no-script`
- `bun run prebuild` — format, lint --fix, test, and typecheck
- `bun build:exe` — run prebuild, then compile a standalone executable to `dist/{{compiledBin}}`
- `bun release` / `bun release:minor` / `bun release:major` — bump, changelog, build, push + tags

## Getting started

```bash
bun start
bun dev
bun test
bun build:exe
```

Dependencies are installed with `bun install` on create.

## Release

```bash
bun release          # patch
bun release:minor
bun release:major
```

Runs version bump + tag, regenerates `CHANGELOG.md`, `build:exe` (includes prebuild), amends the release commit, then `git push && git push --tags`.

A git repo is initialized with an initial commit on create.

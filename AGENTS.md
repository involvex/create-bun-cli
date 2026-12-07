# AGENTS.md

Guidance for agents working in `@involvex/create-bun-cli`, a Bun CLI that scaffolds new Bun CLI projects.

> Source note: `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` are not present in this
> repository. This file is based on `README.md`, `package.json`, `bunfig.toml`, `tsconfig.json`, and
> the files under `src/` and `templates/`.

## Useful Commands

Run these from the repository root (Bun is required; `engines.bun` is `>=1.3.0`).

| Command                                       | Purpose                                                                           |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| `bun install`                                 | Install dependencies (`@types/bun`) and refresh `bun.lock`.                       |
| `bun link`                                    | Link a local checkout so `create-bun-cli` is available globally.                  |
| `bun start`                                   | Run `src/index.ts` from source (`bun run src/index.ts`).                          |
| `bun test`                                    | Run the `bun:test` suites under `src/` (`bunfig.toml` `[test] root`).             |
| `bun format`                                  | Format with `bun fmt` (no semicolons, 100-column width, sorted imports).          |
| `bun lint`                                    | Lint with `bun lint` (type-aware, `eqeqeq: smart`).                               |
| `bun check --no-script`                       | Typecheck with Bun's checker; `tsconfig.json` uses `strict` and `noEmit`.         |
| `bun run pack:check`                          | Assert `package.json` `files` paths exist and `npm pack --dry-run` includes them. |
| `bun verify`                                  | format + lint --fix + typecheck + test + pack:check (also `prepublishOnly`).      |
| `bunx create-bun-cli <name> --author <scope>` | One-shot run from the registry.                                                   |
| `npm login` then `npm publish`                | Publish; `prepublishOnly` runs `bun verify` first.                                |

Manual smoke test of the CLI:

```bash
bun run src/index.ts my-cli --author involvex
bun run src/index.ts . --author involvex   # scaffold into the current folder
bun run src/index.ts my-cli --author involvex --dir ./apps --dry-run
bun run src/index.ts my-cli --author involvex --template publishable --with-ci
bun run src/index.ts --help
bun run src/index.ts --version
bun run src/index.ts --about
```

Run `bun verify` (or the individual format/lint/check/test/pack:check commands) before committing.
CI (`.github/workflows/ci.yml`) mirrors these checks on push/PR to `main`.

## Source layout

| File                       | Role                                                                              |
| -------------------------- | --------------------------------------------------------------------------------- |
| `src/index.ts`             | CLI entry; engine check, prompts, `fail()`, calls `scaffold` (`import.meta.main`) |
| `src/parse-args.ts`        | `parseArgs` → `ParseResult` union, help/version/about, `didYouMean`               |
| `src/resolve-target.ts`    | npm name/scope validation, `--dir` target resolution                              |
| `src/scaffold.ts`          | file generation from templates, install/git, `--force` backups, dry-run           |
| `src/engines.ts`           | `engines.bun` check, `Bun.which` / `commandExists`                                |
| `src/presets.ts`           | `--template` / extras resolution (`minimal` \| `standard` \| `publishable`)       |
| `src/render.ts`            | `{{placeholder}}` template renderer                                               |
| `src/e2e.test.ts`          | Spawns CLI in a temp dir; asserts generated `--about` and `bun test`              |
| `scripts/check-pack.ts`    | `files` allowlist + `npm pack --dry-run` gate                                     |
| `templates/**`             | bunfig, tsconfig, README, entry, tests, release scripts, extras                   |
| `.github/workflows/ci.yml` | Repo CI: test, format check, lint, typecheck, pack:check                          |
| `CHANGELOG.md`             | Keep-a-Changelog release notes for this package                                   |

## Technologies

- **Runtime / package manager:** Bun (>=1.3.0). Use Bun instead of npm, pnpm, or yarn for Node tasks.
  Startup compares `Bun.version` to `package.json` `engines.bun`.
- **Language:** TypeScript, ESM (`"type": "module"`), strict mode, target ES2022, `moduleResolution:
"bundler"`, `verbatimModuleSyntax`, `allowImportingTsExtensions`, `noEmit`.
- **Testing:** `bun:test` with `describe` / `test` / `expect`; tests live beside their sources as
  `*.test.ts` under `src/` (`[test] root = "./src"`).
- **Runtime APIs:** `Bun.write`, `Bun.file`, `Bun.spawnSync`, `Bun.which`; plus `node:fs`,
  `node:fs/promises`, `node:path`, `node:url`, and `node:readline/promises` for interactive prompts.
- **Config:** `bunfig.toml` for lint/fmt/test; `tsconfig.json` for typechecking.
- **Shelling out:** Git (`init -b main`, `add`, `commit`) and Bun for generated release scripts
  (`templates/scripts/release.ts`; PowerShell wrapper optional).
- **Publishing:** npm registry, public scoped package, `files` allowlist in `package.json`.

## Best Practices

- **Validate before writing.** `parseArgs` and `resolveTarget` check the author scope, name, unknown
  options, and an empty target directory before `scaffold()` creates anything. Keep new validation
  early in the flow.
- **Keep validation rules in one place.** `isValidPackageName`, `toNpmScope`, and `scopedPackageName`
  in `src/resolve-target.ts` define the naming rules (lowercase, no leading `.`/`_`, length, reserved
  names); import them rather than duplicating logic.
- **Scope normalization:** strip a leading `@`, lowercase, and reject invalid segments. Package names
  are always `@<scope>/<name>`.
- **CLI parsing is pure.** `parseArgs` returns a discriminated union (no `process.exit`); `main`
  handles exits, prompts, and `--yes`.
- **Test with isolated temp dirs.** `src/scaffold.test.ts` / `src/e2e.test.ts` use `mkdtemp` and clean
  up in `afterEach`; follow that pattern for filesystem tests, and assert on generated `package.json`,
  CLI flags, `bun.lock`, and git state.
- **Verify generated CLIs by running them.** Tests spawn `bun run src/index.ts --about` /
  `--version`; keep the shebang `#!/usr/bin/env bun` on generated entries.
- **Published surface is explicit.** `package.json` `files` lists the runtime `src/*.ts` modules,
  `templates`, `LICENSE`, and `README.md`. Update it (and `pack:check`) when adding source files or
  templates.
- **Windows-safe commands.** Use `Get-ChildItem`/`dir`, `Remove-Item`, `Copy-Item`, and `Move-Item`
  in shell steps. Use the `write` tool for files containing `<`, `>`, `&`, `$`, or other special
  characters.
- **Release discipline.** Generated projects require a clean working tree, a `package.json` version
  equal to the git tag, and a tag that does not already exist on origin. Patch releases push
  automatically; minor/major prompt first. Keep this repo's `CHANGELOG.md` updated for user-facing
  changes.

## Guidelines

- Update documentation (`README.md`, `CHANGELOG.md`, this file) when CLI behavior, scripts, or
  generated files change.
- Keep generated-file templates in sync under `templates/` (`{{name}}`, `{{author}}`, `{{pkgName}}`,
  `{{compiledBin}}`, `{{year}}`). `src/scaffold.ts` renders them via `src/render.ts`; do not re-embed
  file bodies as string constants.
- `bunfig.toml` conventions: no semicolons, `printWidth = 100`, sorted imports, type-aware linting,
  `eqeqeq: ["error", "smart"]`. Match these in new code and generated projects.
- Generated project scripts: `start`, `dev`, `test` (standard+), `format`, `lint`, `check`
  (`bun check --no-script`), `prebuild` (format + lint --fix + test + check), `build:exe`
  (`bun compile --aot` to `dist/<name>.exe` on Windows or `dist/<name>` elsewhere), `changelog`,
  `release` / `release:minor` / `release:major` via `scripts/release.ts`. Preserve these names and
  behaviors.
- Generated entry points expose `-h/--help`, `-v/--version`, and `--about` (reads `package.json`).
- Git initialization uses `git init -b main` and one-off identity via `git -c user.name=... -c
user.email=...`. Do not change the user's global git config. If init/commit fails, warn and
  continue. Prefer `--email` when provided.
- Scaffolding refuses a non-empty target directory unless `--force`/`--overwrite` (existing scaffold
  files are copied to `*.bak` before overwrite). Use `.` only for an empty current folder (or with
  `--force`); the folder name becomes the short package name. Nesting uses `--dir <parent>`.
- Escape hatches: `--no-install`, `--no-git`. Missing `bun`/`git` on PATH yields a clear error.
- Do not install APKs, start activities, or otherwise drive physical Android devices from this repo.
- Prefer small, focused changes with a matching test; run `bun verify` before proposing a commit or
  PR.

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Template system under `templates/` with `{{placeholder}}` rendering (`src/render.ts`)
- Presets: `--template minimal|standard|publishable` and `--publish`
- Generated project extras: `--with-license`, `--with-ci`, `--with-editorconfig`, `--with-contributing`
- Cross-platform `scripts/release.ts` (PowerShell wrapper retained)
- Sample `src/index.test.ts`, `test` / `check` scripts, and `bun test` in generated `prebuild`
- CLI ergonomics: `--dry-run`, `--force`/`--overwrite`, `--dir`, metadata flags, `--verbose`,
  `--no-install`, `--no-git`, `--yes`, interactive prompts, did-you-mean for unknown options
- Engines check against `package.json` `engines.bun`, strict npm name/scope validation
- Platform-aware `bin` paths (`.exe` on Windows)
- Repo CI workflow (`.github/workflows/ci.yml`), `bun verify`, and `pack:check`
- E2E smoke test spawning the CLI in a temp directory

### Changed

- Generated `prebuild` uses `bun check --no-script`
- Git init uses `git init -b main` with soft-fail warnings

## [0.1.1] - 2026-12-06

### Added

- Initial public scaffolder surface for scoped Bun CLI projects

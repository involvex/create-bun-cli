# Suggested features for create-bun-cli

Snapshot: a Bun scaffolder that writes a minimal CLI project (package.json,
bunfig.toml, tsconfig.json, src/index.ts, README, CHANGELOG, scripts/release.ps1),
runs `bun install`, and initializes git with one commit.

## P0 — Correctness and cross-platform

1. Cross-platform `bin`/build output. Derive the compiled filename from
   `process.platform` (`.exe` on win32, extensionless elsewhere) or emit
   both scripts; add a test that asserts the bin path matches the compile
   outfile. Files: `src/scaffold.ts`, `src/scaffold.test.ts`.
2. Guarantee typechecking in generated `prebuild`: use `bun check --no-script`
   so a user-defined `check` script cannot skip it. Files: `src/scaffold.ts`,
   `src/scaffold.test.ts`.
3. Strict npm name validation in `resolve-target.ts`: lowercase only, no
   leading `.`/`_`, length limit, reserved names; apply to both `<name>` and
   `--author` scope. Add table-driven tests.
4. Deterministic git setup: `git init -b main`, detect an already-initialized
   repo, and fall back cleanly when git identity/commit fails. Do not touch
   global git config.
5. Graceful missing-tool handling: friendly error when `bun`/`git` are not on
   PATH, plus `--no-install` and `--no-git` escape hatches.
6. Runtime Bun version check against `engines.bun` (>=1.3.0) at startup.

## P1 — CLI ergonomics (create-bun-cli itself)

7. Add `--version`, `--about` and richer `--help` (examples, all options).
   Extract `parseArgs` into a testable module (or export it and guard
   `main()` behind `import.meta.main`) so `index.ts` can be imported in tests.
8. Add `--dry-run` (preview file list and package.json without writing),
   `--force`/`--overwrite` with a backup, and `--verbose` logging.
9. Interactive fallback: prompt for name/author when omitted, default
   `--author` from `git config user.name` or env, and `--yes` for non-interactive use.
10. Metadata flags: `--description`, `--license`, `--email`, and `--scope`
    as an alias for `--author`; thread them into package.json and README.
11. `--dir <path>` / nested target paths while keeping single-segment package
    name validation.
12. Consistent error helper with "did you mean …?" suggestions for mistyped
    options; unify the duplicated try/catch blocks in `index.ts`.

## P2 — Generated project improvements

13. Move all embedded file bodies (bunfig, tsconfig, .gitignore, README,
    entry source, CHANGELOG) into `templates/` as real files with `{{name}}`,
    `{{author}}`, `{{pkgName}}` placeholders and a small renderer; keep
    `release.ps1` there too. Update `package.json` `files`.
14. Add a `test` script and a sample `src/index.test.ts` to generated projects;
    wire `bun test` into `prebuild`; add an explicit `check` script only if it
    uses `bun check --no-script`.
15. Optional extras via flags: `--with-license`, `--with-ci`,
    `--with-editorconfig`, `--with-contributing`. Generate a GitHub Actions
    CI workflow running test/format/lint/typecheck.
16. Cross-platform release: generate `scripts/release.ts` (Bun-based) or
    `release.sh` on non-Windows and keep `release.ps1` on Windows; share the
    release logic instead of duplicating it.
17. Publish-ready preset (`--publish` or `--template publishable`): add
    `publishConfig`, `files`, `prepublishOnly` (test + format + lint + typecheck),
    and reconsider `private: true`.
18. Presets: `--template minimal|standard|publishable` to bundle groups of
    the above flags.

## P3 — Tests and CI for this repo

19. Unit-test `parseArgs`: help/version exit, `--author=x`, missing values,
    unknown options, extra positional args, invalid scope failing early.
20. Split `scaffold.test.ts` into focused tests: generated package.json,
    entry CLI flags (help/version/about/unknown), file contents, bun.lock and
    installed deps, git state, non-empty target rejection, `.` in-place flow.
21. Add an e2e smoke test that spawns the CLI in a temp dir and then runs the
    generated project's `--about` and `bun test`.
22. Add `.github/workflows/ci.yml` (bun test, format check, lint,
    `bun check --no-script`) and make `prepublishOnly` run the same checks;
    add a package dry-run/pack check for the `files` allowlist.

## P4 — Documentation

23. Expand README: generated file tree, full options table, exit codes,
    troubleshooting, Windows vs Unix binary naming, and template/preset docs.
24. Add this repo's CHANGELOG.md and a short release/versioning section.
25. Keep AGENTS.md in sync with new scripts, templates, and commands.

## Suggested milestones

- M1: P0 correctness + P3 tests (no new public surface).
- M2: P1 CLI flags, with tests.
- M3: P2 templates system + generated-project features.
- M4: P3 CI + P4 docs.

## Verification for each change

`bun test`, `bun format`, `bun lint`, `bun check --no-script`, plus a manual
scaffold in a temp dir: `bun run src/index.ts demo --author demo` then
`bun run src/index.ts --about` inside the generated project.

import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { parseTemplate, type TemplateKind } from "./presets.ts"

export type ParsedArgs = {
  nameArg: string
  author: string
  dir?: string
  description?: string
  license?: string
  email?: string
  dryRun: boolean
  force: boolean
  verbose: boolean
  noInstall: boolean
  noGit: boolean
  yes: boolean
  template?: TemplateKind
  withLicense: boolean
  withCi: boolean
  withEditorconfig: boolean
  withContributing: boolean
}

export type ParseResult =
  | { ok: true; action: "help" | "version" | "about" }
  | { ok: true; value: ParsedArgs; incomplete?: { missingName: boolean; missingAuthor: boolean } }
  | { ok: false; error: string }

const KNOWN_FLAGS = [
  "--author",
  "--scope",
  "--dir",
  "--description",
  "--license",
  "--email",
  "--dry-run",
  "--force",
  "--overwrite",
  "--verbose",
  "--no-install",
  "--no-git",
  "--yes",
  "--template",
  "--publish",
  "--with-license",
  "--with-ci",
  "--with-editorconfig",
  "--with-contributing",
  "--help",
  "-h",
  "--version",
  "-v",
  "--about",
] as const

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  const curr = Array.from({ length: b.length + 1 }, () => 0)
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min((prev[j] ?? 0) + 1, (curr[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost)
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j] ?? 0
    }
  }
  return prev[b.length] ?? 0
}

export function didYouMean(input: string, candidates: readonly string[]): string | undefined {
  let best: string | undefined
  let bestDist = Infinity
  for (const candidate of candidates) {
    const dist = levenshtein(input, candidate)
    if (dist < bestDist && dist <= 3) {
      bestDist = dist
      best = candidate
    }
  }
  return best
}

export function printUsage(): void {
  console.log(`Usage: create-bun-cli <name> --author <author> [options]

Scaffold a simple Bun CLI project under ./<name> (or --dir/<name>).
Use "." to scaffold in the current directory (folder name = short package name).
Package name is always scoped: @<author>/<name>.

Options:
  --author, --scope <author>  Package author / npm scope (required unless prompted)
  --dir <path>                Parent directory for the project
  --description <text>        package.json description
  --license <spdx>            package.json license (implies LICENSE file)
  --email <email>             Author email (git commit identity)
  --template <name>           minimal | standard (default) | publishable
  --publish                   Alias for --template publishable
  --with-license              Add MIT LICENSE
  --with-ci                   Add GitHub Actions CI workflow
  --with-editorconfig         Add .editorconfig
  --with-contributing         Add CONTRIBUTING.md
  --dry-run                   Preview files and package.json without writing
  --force, --overwrite        Overwrite existing scaffold files (backs up to *.bak)
  --verbose                   Log each write / install / git step
  --no-install                Skip bun install
  --no-git                    Skip git init / initial commit
  --yes                       Never prompt; fail if required args are missing
  -h, --help                  Show this help
  -v, --version               Show version
      --about                 Show package name, version, and author

Examples:
  create-bun-cli my-cli --author involvex
  create-bun-cli . --author involvex
  create-bun-cli my-cli --author involvex --dir ./apps
  create-bun-cli my-cli --author involvex --template publishable --with-ci
  create-bun-cli my-cli --author involvex --dry-run
  create-bun-cli my-cli --author involvex --no-git --no-install
`)
}

export async function printVersion(): Promise<void> {
  const pkg = await loadOwnPackage()
  console.log(pkg.version)
}

export async function printAbout(): Promise<void> {
  const pkg = await loadOwnPackage()
  console.log(`${pkg.name} v${pkg.version}`)
  if (pkg.author) {
    console.log(`Author: ${pkg.author}`)
  }
  if (pkg.description) {
    console.log(pkg.description)
  }
}

async function loadOwnPackage(): Promise<{
  name: string
  version: string
  author?: string
  description?: string
}> {
  const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "..", "package.json")
  return (await Bun.file(pkgPath).json()) as {
    name: string
    version: string
    author?: string
    description?: string
  }
}

function readValue(
  argv: string[],
  i: number,
  flag: string,
): { value: string; nextIndex: number } | { error: string } {
  const current = argv[i]
  if (current !== undefined && current.startsWith(`${flag}=`)) {
    const value = current.slice(flag.length + 1)
    if (value.length === 0) {
      return { error: `${flag} requires a value` }
    }
    return { value, nextIndex: i }
  }
  const value = argv[i + 1]
  if (value === undefined || value.startsWith("-")) {
    return { error: `${flag} requires a value` }
  }
  return { value, nextIndex: i + 1 }
}

function buildValue(partial: {
  nameArg: string
  author: string
  dir?: string
  description?: string
  license?: string
  email?: string
  dryRun: boolean
  force: boolean
  verbose: boolean
  noInstall: boolean
  noGit: boolean
  yes: boolean
  template?: TemplateKind
  withLicense: boolean
  withCi: boolean
  withEditorconfig: boolean
  withContributing: boolean
}): ParsedArgs {
  return partial
}

/**
 * Parse argv into a result union. Does not call process.exit.
 * When name/author are missing, returns incomplete flags so the caller can prompt.
 */
export function parseArgs(argv: string[]): ParseResult {
  let nameArg: string | undefined
  let author: string | undefined
  let dir: string | undefined
  let description: string | undefined
  let license: string | undefined
  let email: string | undefined
  let dryRun = false
  let force = false
  let verbose = false
  let noInstall = false
  let noGit = false
  let yes = false
  let template: TemplateKind | undefined
  let withLicense = false
  let withCi = false
  let withEditorconfig = false
  let withContributing = false

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === undefined) continue

    if (arg === "-h" || arg === "--help") {
      return { ok: true, action: "help" }
    }
    if (arg === "-v" || arg === "--version") {
      return { ok: true, action: "version" }
    }
    if (arg === "--about") {
      return { ok: true, action: "about" }
    }

    if (arg === "--dry-run") {
      dryRun = true
      continue
    }
    if (arg === "--force" || arg === "--overwrite") {
      force = true
      continue
    }
    if (arg === "--verbose") {
      verbose = true
      continue
    }
    if (arg === "--no-install") {
      noInstall = true
      continue
    }
    if (arg === "--no-git") {
      noGit = true
      continue
    }
    if (arg === "--yes") {
      yes = true
      continue
    }
    if (arg === "--publish") {
      template = "publishable"
      continue
    }
    if (arg === "--with-license") {
      withLicense = true
      continue
    }
    if (arg === "--with-ci") {
      withCi = true
      continue
    }
    if (arg === "--with-editorconfig") {
      withEditorconfig = true
      continue
    }
    if (arg === "--with-contributing") {
      withContributing = true
      continue
    }

    const stringFlags: Array<{
      flag: string
      set: (value: string) => void
    }> = [
      { flag: "--author", set: (v) => (author = v) },
      { flag: "--scope", set: (v) => (author = v) },
      { flag: "--dir", set: (v) => (dir = v) },
      { flag: "--description", set: (v) => (description = v) },
      { flag: "--license", set: (v) => (license = v) },
      { flag: "--email", set: (v) => (email = v) },
      {
        flag: "--template",
        set: (v) => {
          template = parseTemplate(v)
        },
      },
    ]

    let matched = false
    for (const { flag, set } of stringFlags) {
      if (arg === flag || arg.startsWith(`${flag}=`)) {
        const result = readValue(argv, i, flag)
        if ("error" in result) {
          return { ok: false, error: result.error }
        }
        try {
          set(result.value)
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          return { ok: false, error: message }
        }
        i = result.nextIndex
        matched = true
        break
      }
    }
    if (matched) continue

    if (arg.startsWith("-")) {
      const suggestion = didYouMean(arg, KNOWN_FLAGS)
      const hint = suggestion !== undefined ? ` (did you mean ${suggestion}?)` : ""
      return { ok: false, error: `Unknown option: ${arg}${hint}` }
    }

    if (nameArg !== undefined) {
      return { ok: false, error: `Unexpected argument: ${arg}` }
    }
    nameArg = arg
  }

  const shared = {
    dir,
    description,
    license,
    email,
    dryRun,
    force,
    verbose,
    noInstall,
    noGit,
    yes,
    template,
    withLicense,
    withCi,
    withEditorconfig,
    withContributing,
  }

  if (nameArg === undefined || author === undefined) {
    return {
      ok: true,
      value: buildValue({
        nameArg: nameArg ?? "",
        author: author ?? "",
        ...shared,
      }),
      incomplete: {
        missingName: nameArg === undefined,
        missingAuthor: author === undefined,
      },
    }
  }

  return {
    ok: true,
    value: buildValue({
      nameArg,
      author,
      ...shared,
    }),
  }
}

import { copyFile, mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { commandExists } from "./engines.ts"
import { scopedPackageName } from "./resolve-target.ts"

const TEMPLATES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "templates")

export type ScaffoldOptions = {
  name: string
  author: string
  targetDir: string
  description?: string
  license?: string
  email?: string
  noInstall?: boolean
  noGit?: boolean
  force?: boolean
  verbose?: boolean
  dryRun?: boolean
  /** Override for tests; defaults to process.platform. */
  platform?: NodeJS.Platform
}

export function compiledBinName(
  name: string,
  platform: NodeJS.Platform = process.platform,
): string {
  return platform === "win32" ? `${name}.exe` : name
}

export function compiledBinPath(
  name: string,
  platform: NodeJS.Platform = process.platform,
): string {
  return `./dist/${compiledBinName(name, platform)}`
}

export function packageJsonContent(options: {
  name: string
  author: string
  description?: string
  license?: string
  platform?: NodeJS.Platform
}): string {
  const { name, author, description, license } = options
  const platform = options.platform ?? process.platform
  const pkgName = scopedPackageName(author, name)
  const binPath = compiledBinPath(name, platform)
  const outfile = `./dist/${name}`

  const pkg: Record<string, unknown> = {
    name: pkgName,
    version: "0.1.0",
    description: description ?? `${pkgName} CLI`,
    author,
    private: true,
    type: "module",
    main: "src/index.ts",
    module: "src/index.ts",
    bin: {
      [name]: binPath,
    },
    scripts: {
      start: "bun run src/index.ts",
      dev: "bun --hot src/index.ts",
      format: "bun fmt",
      lint: "bun lint",
      prebuild: "bun run format && bun lint --fix && bun check --no-script",
      "build:exe": `bun run prebuild && bun compile --aot ./src/index.ts --outfile ${outfile}`,
      changelog: "conventional-changelog -p angular -i CHANGELOG.md -r 0",
      release: "powershell -File scripts/release.ps1",
      "release:minor": "powershell -File scripts/release.ps1 -Bump minor",
      "release:major": "powershell -File scripts/release.ps1 -Bump major",
    },
    devDependencies: {
      "@types/bun": "latest",
      "conventional-changelog": "^8.1.0",
      "conventional-changelog-angular": "^9.0.0",
    },
  }

  if (license !== undefined) {
    pkg.license = license
  }

  return `${JSON.stringify(pkg, null, 2)}\n`
}

function entrySource(binName: string): string {
  return `#!/usr/bin/env bun

import pkg from "../package.json" with { type: "json" }

type PackageInfo = {
  name: string
  version: string
  description?: string
  author?: string
}

const packageInfo = pkg as PackageInfo

function printHelp(): void {
  console.log(\`\${packageInfo.name} — \${packageInfo.description ?? "CLI"}

Usage:
  ${binName} [options]

Options:
  -h, --help     Show this help
  -v, --version  Show version
      --about    Show package name, version, and author
\`)
}

function printVersion(): void {
  console.log(packageInfo.version)
}

function printAbout(): void {
  console.log(\`\${packageInfo.name} v\${packageInfo.version}\`)
  if (packageInfo.author) {
    console.log(\`Author: \${packageInfo.author}\`)
  }
}

const args = process.argv.slice(2)

if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
  printHelp()
  process.exit(0)
}

if (args.includes("-v") || args.includes("--version")) {
  printVersion()
  process.exit(0)
}

if (args.includes("--about")) {
  printAbout()
  process.exit(0)
}

const unknown = args.find((arg) => arg.startsWith("-"))
if (unknown !== undefined) {
  console.error(\`Unknown option: \${unknown}\`)
  console.error("Try '${binName} --help' for usage.")
  process.exit(1)
}

console.error(\`Unexpected argument: \${args[0]}\`)
console.error("Try '${binName} --help' for usage.")
process.exit(1)
`
}

const BUNFIG = `[lint]
typeAware = true

[lint.rules]
eqeqeq = ["error", "smart"]

[fmt]
printWidth = 100
semi = false
sortImports = true
`

const TSCONFIG = `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "types": ["bun"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "verbatimModuleSyntax": true,
    "noImplicitOverride": true
  },
  "include": ["src"]
}
`

const GITIGNORE = `node_modules/
dist/
.env
.env.*
!.env.example
*.log
.DS_Store
Thumbs.db
`

function readme(pkgName: string, binName: string, platform: NodeJS.Platform): string {
  const compiled = compiledBinName(binName, platform)
  return `# ${pkgName}

Simple Bun CLI scaffolded with \`create-bun-cli\`.

## Scripts

- \`bun start\` — run \`src/index.ts\`
- \`bun dev\` — run with hot reload (\`bun --hot src/index.ts\`)
- \`${binName} --help\` / \`--version\` / \`--about\` — built-in CLI flags
- \`bun format\` — format with \`bun fmt\`
- \`bun lint\` — lint with \`bun lint\`
- \`bun run prebuild\` — format, lint --fix, and \`bun check --no-script\`
- \`bun build:exe\` — run prebuild, then compile a standalone executable to \`dist/${compiled}\`
- \`bun release\` / \`bun release:minor\` / \`bun release:major\` — bump, changelog, build, push + tags

## Getting started

\`\`\`bash
bun start
bun dev
bun build:exe
\`\`\`

Dependencies are installed with \`bun install\` on create.

## Release

\`\`\`bash
bun release          # patch
bun release:minor
bun release:major
\`\`\`

Runs version bump + tag, regenerates \`CHANGELOG.md\`, \`build:exe\` (includes prebuild), amends the release commit, then \`git push && git push --tags\`.

A git repo is initialized with an initial commit on create.
`
}

function logVerbose(verbose: boolean | undefined, message: string): void {
  if (verbose) {
    console.error(message)
  }
}

function runGit(cwd: string, args: string[]): { ok: boolean; message: string } {
  const result = Bun.spawnSync(["git", ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  })
  const stderr = new TextDecoder().decode(result.stderr).trim()
  const stdout = new TextDecoder().decode(result.stdout).trim()
  if (result.exitCode !== 0) {
    return {
      ok: false,
      message: `git ${args.join(" ")} failed: ${stderr || stdout || `exit ${result.exitCode}`}`,
    }
  }
  return { ok: true, message: stdout }
}

function bunInstall(targetDir: string): void {
  if (!commandExists("bun")) {
    throw new Error("bun was not found on PATH")
  }
  const result = Bun.spawnSync(["bun", "install"], {
    cwd: targetDir,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (result.exitCode !== 0) {
    throw new Error(`bun install failed (exit ${result.exitCode})`)
  }
}

async function pathExists(path: string): Promise<boolean> {
  return Bun.file(path).exists()
}

async function writeScaffoldFile(
  path: string,
  contents: string,
  options: { force?: boolean; verbose?: boolean },
): Promise<void> {
  const exists = await pathExists(path)
  if (exists) {
    if (!options.force) {
      throw new Error(`Refusing to overwrite existing file: ${path} (pass --force)`)
    }
    const backup = `${path}.bak`
    logVerbose(options.verbose, `backup ${path} -> ${backup}`)
    await copyFile(path, backup)
  }
  logVerbose(options.verbose, `write ${path}`)
  await Bun.write(path, contents)
}

export function plannedFiles(_name?: string): string[] {
  return [
    "package.json",
    "bunfig.toml",
    "tsconfig.json",
    ".gitignore",
    "README.md",
    "CHANGELOG.md",
    "src/index.ts",
    "scripts/release.ps1",
  ]
}

export async function scaffold(options: ScaffoldOptions): Promise<void> {
  const {
    name,
    author,
    targetDir,
    description,
    license,
    email,
    noInstall = false,
    noGit = false,
    force = false,
    verbose = false,
    dryRun = false,
  } = options
  const platform = options.platform ?? process.platform
  const pkgName = scopedPackageName(author, name)
  const pkgJson = packageJsonContent({ name, author, description, license, platform })

  if (dryRun) {
    console.log("Dry run — would create:")
    for (const file of plannedFiles(name)) {
      console.log(`  ${join(targetDir, file)}`)
    }
    console.log("")
    console.log("package.json:")
    console.log(pkgJson)
    return
  }

  if (!noInstall && !commandExists("bun")) {
    throw new Error("bun was not found on PATH")
  }
  if (!noGit && !commandExists("git")) {
    throw new Error("git was not found on PATH")
  }

  const srcDir = join(targetDir, "src")
  const scriptsDir = join(targetDir, "scripts")
  const releaseTemplate = join(TEMPLATES_DIR, "scripts", "release.ps1")
  const releaseScript = await Bun.file(releaseTemplate).text()

  await mkdir(srcDir, { recursive: true })
  await mkdir(scriptsDir, { recursive: true })

  const files: Array<[string, string]> = [
    [join(targetDir, "package.json"), pkgJson],
    [join(targetDir, "bunfig.toml"), BUNFIG],
    [join(targetDir, "tsconfig.json"), TSCONFIG],
    [join(targetDir, ".gitignore"), GITIGNORE],
    [join(targetDir, "README.md"), readme(pkgName, name, platform)],
    [join(targetDir, "CHANGELOG.md"), `# Changelog\n`],
    [join(srcDir, "index.ts"), entrySource(name)],
    [join(scriptsDir, "release.ps1"), releaseScript],
  ]

  for (const [path, contents] of files) {
    await writeScaffoldFile(path, contents, { force, verbose })
  }

  if (!noInstall) {
    logVerbose(verbose, "bun install")
    bunInstall(targetDir)
  } else {
    logVerbose(verbose, "skip bun install (--no-install)")
  }

  if (!noGit) {
    logVerbose(verbose, "git init / commit")
    await gitSetup(targetDir, pkgName, author, email, verbose)
  } else {
    logVerbose(verbose, "skip git (--no-git)")
  }
}

async function gitSetup(
  targetDir: string,
  name: string,
  author: string,
  email: string | undefined,
  verbose: boolean | undefined,
): Promise<void> {
  const headPath = join(targetDir, ".git", "HEAD")
  const alreadyInitialized = await pathExists(headPath)

  if (!alreadyInitialized) {
    const init = runGit(targetDir, ["init", "-b", "main"])
    if (!init.ok) {
      console.error(`Warning: ${init.message}`)
      return
    }
    logVerbose(verbose, "git init -b main")
  } else {
    logVerbose(verbose, "git already initialized; skipping init")
  }

  // core.safecrlf=false avoids hard-failing on Windows CRLF warnings
  const add = runGit(targetDir, ["-c", "core.safecrlf=false", "add", "."])
  if (!add.ok) {
    console.error(`Warning: ${add.message}`)
    return
  }

  const commitEmail = email ?? `${author}@users.noreply.local`
  const commit = runGit(targetDir, [
    "-c",
    `user.name=${author}`,
    "-c",
    `user.email=${commitEmail}`,
    "-c",
    "core.safecrlf=false",
    "commit",
    "-m",
    `chore: initial commit for ${name}`,
  ])
  if (!commit.ok) {
    console.error(`Warning: ${commit.message}`)
    return
  }
  logVerbose(verbose, "git commit created")
}

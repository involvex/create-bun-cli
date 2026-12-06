import { mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { scopedPackageName } from "./resolve-target.ts"

const TEMPLATES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "templates")

export type ScaffoldOptions = {
  name: string
  author: string
  targetDir: string
}

function packageJson(name: string, author: string): string {
  const pkgName = scopedPackageName(author, name)
  return `${JSON.stringify(
    {
      name: pkgName,
      version: "0.1.0",
      description: `${pkgName} CLI`,
      author,
      private: true,
      type: "module",
      main: "src/index.ts",
      module: "src/index.ts",
      bin: {
        [name]: `./dist/${name}.exe`,
      },
      scripts: {
        start: "bun run src/index.ts",
        dev: "bun --hot src/index.ts",
        format: "bun fmt",
        lint: "bun lint",
        prebuild: "bun run format && bun lint --fix && bun check",
        "build:exe": `bun run prebuild && bun compile --aot ./src/index.ts --outfile ./dist/${name}`,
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
    },
    null,
    2,
  )}\n`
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

function readme(pkgName: string, binName: string): string {
  return `# ${pkgName}

Simple Bun CLI scaffolded with \`create-bun-cli\`.

## Scripts

- \`bun start\` — run \`src/index.ts\`
- \`bun dev\` — run with hot reload (\`bun --hot src/index.ts\`)
- \`${binName} --help\` / \`--version\` / \`--about\` — built-in CLI flags
- \`bun format\` — format with \`bun fmt\`
- \`bun lint\` — lint with \`bun lint\`
- \`bun run prebuild\` — format, lint --fix, and \`bun check\`
- \`bun build:exe\` — run prebuild, then compile a standalone executable to \`dist/${binName}.exe\`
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

async function runGit(cwd: string, args: string[]): Promise<void> {
  const result = Bun.spawnSync(["git", ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  })
  if (result.exitCode !== 0) {
    const stderr = new TextDecoder().decode(result.stderr).trim()
    const stdout = new TextDecoder().decode(result.stdout).trim()
    throw new Error(
      `git ${args.join(" ")} failed: ${stderr || stdout || `exit ${result.exitCode}`}`,
    )
  }
}

async function bunInstall(targetDir: string): Promise<void> {
  const result = Bun.spawnSync(["bun", "install"], {
    cwd: targetDir,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (result.exitCode !== 0) {
    throw new Error(`bun install failed (exit ${result.exitCode})`)
  }
}

async function gitInitAndCommit(targetDir: string, name: string, author: string): Promise<void> {
  await runGit(targetDir, ["init"])
  await runGit(targetDir, ["add", "."])
  // -c sets identity for this commit only; does not change git config
  await runGit(targetDir, [
    "-c",
    `user.name=${author}`,
    "-c",
    `user.email=${author}@users.noreply.local`,
    "commit",
    "-m",
    `chore: initial commit for ${name}`,
  ])
}

export async function scaffold(options: ScaffoldOptions): Promise<void> {
  const { name, author, targetDir } = options
  const pkgName = scopedPackageName(author, name)
  const srcDir = join(targetDir, "src")
  const scriptsDir = join(targetDir, "scripts")
  const releaseTemplate = join(TEMPLATES_DIR, "scripts", "release.ps1")
  const releaseScript = await Bun.file(releaseTemplate).text()

  await mkdir(srcDir, { recursive: true })
  await mkdir(scriptsDir, { recursive: true })

  await Promise.all([
    Bun.write(join(targetDir, "package.json"), packageJson(name, author)),
    Bun.write(join(targetDir, "bunfig.toml"), BUNFIG),
    Bun.write(join(targetDir, "tsconfig.json"), TSCONFIG),
    Bun.write(join(targetDir, ".gitignore"), GITIGNORE),
    Bun.write(join(targetDir, "README.md"), readme(pkgName, name)),
    Bun.write(join(targetDir, "CHANGELOG.md"), `# Changelog\n`),
    Bun.write(join(srcDir, "index.ts"), entrySource(name)),
    Bun.write(join(scriptsDir, "release.ps1"), releaseScript),
  ])

  await bunInstall(targetDir)
  await gitInitAndCommit(targetDir, pkgName, author)
}

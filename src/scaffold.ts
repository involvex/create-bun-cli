import { mkdir } from "node:fs/promises"
import { join } from "node:path"

export type ScaffoldOptions = {
  name: string
  author: string
  targetDir: string
}

function packageJson(name: string, author: string): string {
  return `${JSON.stringify(
    {
      name,
      version: "0.1.0",
      description: `${name} CLI`,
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
        format: "bun fmt",
        lint: "bun lint",
        prebuild: "bun run format && bun lint --fix && bun check",
        "build:exe": `bun run prebuild && bun compile --aot ./src/index.ts --outfile ./dist/${name}`,
      },
      devDependencies: {
        "@types/bun": "latest",
      },
    },
    null,
    2,
  )}\n`
}

function entrySource(name: string): string {
  return `#!/usr/bin/env bun

const args = process.argv.slice(2)
console.log("${name}", args.length > 0 ? args.join(" ") : "(no args)")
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

function readme(name: string): string {
  return `# ${name}

Simple Bun CLI scaffolded with \`create-bun-cli\`.

## Scripts

- \`bun start\` — run \`src/index.ts\`
- \`bun format\` — format with \`bun fmt\`
- \`bun lint\` — lint with \`bun lint\`
- \`bun run prebuild\` — format, lint --fix, and \`bun check\`
- \`bun build:exe\` — run prebuild, then compile a standalone executable to \`dist/${name}.exe\`

## Getting started

\`\`\`bash
bun install
bun start
bun build:exe
\`\`\`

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
  const srcDir = join(targetDir, "src")

  await mkdir(srcDir, { recursive: true })

  await Promise.all([
    Bun.write(join(targetDir, "package.json"), packageJson(name, author)),
    Bun.write(join(targetDir, "bunfig.toml"), BUNFIG),
    Bun.write(join(targetDir, "tsconfig.json"), TSCONFIG),
    Bun.write(join(targetDir, ".gitignore"), GITIGNORE),
    Bun.write(join(targetDir, "README.md"), readme(name)),
    Bun.write(join(srcDir, "index.ts"), entrySource(name)),
  ])

  await gitInitAndCommit(targetDir, name, author)
}

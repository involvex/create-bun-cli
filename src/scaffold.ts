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
`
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
}

#!/usr/bin/env bun

import { existsSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const pkg = (await Bun.file(join(root, "package.json")).json()) as {
  name: string
  files?: string[]
}

const entries = pkg.files ?? []
if (entries.length === 0) {
  console.error("package.json files allowlist is empty")
  process.exit(1)
}

const missing: string[] = []
for (const entry of entries) {
  const path = join(root, entry)
  if (!existsSync(path)) {
    missing.push(entry)
    continue
  }
  statSync(path)
}

if (missing.length > 0) {
  console.error("package.json files allowlist references missing paths:")
  for (const entry of missing) {
    console.error(`  - ${entry}`)
  }
  process.exit(1)
}

console.log(`pack:check ok (${entries.length} entries in files allowlist)`)

const pack = Bun.spawnSync(["npm", "pack", "--dry-run", "--json"], {
  cwd: root,
  stdout: "pipe",
  stderr: "pipe",
})

if (pack.exitCode !== 0) {
  const stderr = new TextDecoder().decode(pack.stderr).trim()
  const stdout = new TextDecoder().decode(pack.stdout).trim()
  console.error(`npm pack --dry-run failed: ${stderr || stdout}`)
  process.exit(pack.exitCode ?? 1)
}

const stdout = new TextDecoder().decode(pack.stdout).trim()

function extractListedFiles(raw: string): string[] | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      const first = parsed[0] as { files?: Array<{ path: string }> } | undefined
      return (first?.files ?? []).map((f) => f.path.replace(/\\/g, "/"))
    }
    if (parsed && typeof parsed === "object") {
      const record = parsed as Record<string, { files?: Array<{ path: string }> }>
      const entry = record[pkg.name] ?? Object.values(record)[0]
      return (entry?.files ?? []).map((f) => f.path.replace(/\\/g, "/"))
    }
  } catch {
    return null
  }
  return null
}

const listed = extractListedFiles(stdout)
if (listed === null) {
  console.log("npm pack --dry-run succeeded (non-JSON output); allowlist paths exist")
  process.exit(0)
}

const required = ["src/index.ts", "src/scaffold.ts", "templates/scripts/release.ts", "README.md"]
const absent = required.filter((path) => !listed.includes(path))
if (absent.length > 0) {
  console.error("npm pack --dry-run is missing required packaged paths:")
  for (const path of absent) {
    console.error(`  - ${path}`)
  }
  process.exit(1)
}

console.log(`npm pack --dry-run ok (${listed.length} files)`)

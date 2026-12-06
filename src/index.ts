#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { join } from "node:path"

import { resolveTarget, scopedPackageName, toNpmScope } from "./resolve-target.ts"
import { scaffold } from "./scaffold.ts"

function printUsage(): void {
  console.error(`Usage: create-bun-cli <name> --author <author>

Scaffold a simple Bun CLI project under ./<name>.
Use "." to scaffold in the current directory (folder name = short package name).
Package name is always scoped: @<author>/<name>.

Options:
  --author <author>  Package author / npm scope (required)
  -h, --help         Show this help
`)
}

type ParsedArgs = {
  nameArg: string
  author: string
}

function parseArgs(argv: string[]): ParsedArgs {
  let nameArg: string | undefined
  let author: string | undefined

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === undefined) continue

    if (arg === "-h" || arg === "--help") {
      printUsage()
      process.exit(0)
    }

    if (arg === "--author") {
      const value = argv[++i]
      if (value === undefined || value.startsWith("-")) {
        throw new Error("--author requires a value")
      }
      author = value
      continue
    }

    if (arg.startsWith("--author=")) {
      author = arg.slice("--author=".length)
      if (author.length === 0) {
        throw new Error("--author requires a value")
      }
      continue
    }

    if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`)
    }

    if (nameArg !== undefined) {
      throw new Error(`Unexpected argument: ${arg}`)
    }
    nameArg = arg
  }

  if (nameArg === undefined) {
    throw new Error("Missing <name>")
  }
  if (author === undefined) {
    throw new Error("Missing --author <author>")
  }
  // Validate early so bad scopes fail before writing files
  toNpmScope(author)

  return { nameArg, author }
}

async function isEmptyDir(dir: string): Promise<boolean> {
  if (!existsSync(dir)) return true
  const entries = await readdir(dir)
  return entries.length === 0
}

async function main(): Promise<void> {
  let parsed: ParsedArgs
  try {
    parsed = parseArgs(process.argv.slice(2))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`Error: ${message}\n`)
    printUsage()
    process.exit(1)
  }

  let target: ReturnType<typeof resolveTarget>
  try {
    target = resolveTarget(process.cwd(), parsed.nameArg)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`Error: ${message}\n`)
    printUsage()
    process.exit(1)
  }

  if (!(await isEmptyDir(target.targetDir))) {
    const label = target.inPlace ? "current directory" : `"${parsed.nameArg}"`
    console.error(`Error: ${label} is not empty`)
    process.exit(1)
  }

  await scaffold({
    name: target.name,
    author: parsed.author,
    targetDir: target.targetDir,
  })

  const pkgName = scopedPackageName(parsed.author, target.name)
  if (target.inPlace) {
    console.log(`Created . (package name: ${pkgName})`)
  } else {
    console.log(
      `Created ${join(target.name)}${process.platform === "win32" ? "\\" : "/"} (${pkgName})`,
    )
  }
  console.log("Ran bun install.")
  console.log("Initialized git repo with initial commit.")
  console.log("")
  console.log("Next:")
  if (!target.inPlace) {
    console.log(`  cd ${target.name}`)
  }
  console.log("  bun start")
  console.log("  bun dev")
  console.log("  bun build:exe")
}

await main()

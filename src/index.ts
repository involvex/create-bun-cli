#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { join, resolve } from "node:path"

import { scaffold } from "./scaffold.ts"

function printUsage(): void {
  console.error(`Usage: create-bun-cli <name> --author <author>

Scaffold a simple Bun CLI project under ./<name>.

Options:
  --author <author>  Package author (required)
  -h, --help         Show this help
`)
}

function isValidName(name: string): boolean {
  if (name.length === 0) return false
  if (/\s/.test(name)) return false
  if (name.includes("/") || name.includes("\\")) return false
  if (name === "." || name === "..") return false
  return true
}

type ParsedArgs = {
  name: string
  author: string
}

function parseArgs(argv: string[]): ParsedArgs {
  let name: string | undefined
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

    if (name !== undefined) {
      throw new Error(`Unexpected argument: ${arg}`)
    }
    name = arg
  }

  if (name === undefined) {
    throw new Error("Missing <name>")
  }
  if (author === undefined) {
    throw new Error("Missing --author <author>")
  }
  if (!isValidName(name)) {
    throw new Error(`Invalid name "${name}": must not contain spaces, /, or \\`)
  }

  return { name, author }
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

  const targetDir = resolve(process.cwd(), parsed.name)

  if (!(await isEmptyDir(targetDir))) {
    console.error(`Error: directory "${parsed.name}" already exists and is not empty`)
    process.exit(1)
  }

  await scaffold({
    name: parsed.name,
    author: parsed.author,
    targetDir,
  })

  console.log(`Created ${join(parsed.name)}${process.platform === "win32" ? "\\" : "/"}`)
  console.log("Initialized git repo with initial commit.")
  console.log("")
  console.log("Next:")
  console.log(`  cd ${parsed.name}`)
  console.log("  bun install")
  console.log("  bun build:exe")
}

await main()

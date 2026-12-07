#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { stdin as input, stdout as output } from "node:process"
import { createInterface } from "node:readline/promises"

import { checkBunEngineSync, commandExists, loadEnginesBunRange } from "./engines.ts"
import { parseArgs, type ParsedArgs, printAbout, printUsage, printVersion } from "./parse-args.ts"
import { resolveTarget, scopedPackageName, toNpmScope } from "./resolve-target.ts"
import { scaffold } from "./scaffold.ts"

function fail(message: string, showUsage = false): never {
  console.error(`Error: ${message}`)
  if (showUsage) {
    console.error("")
    printUsage()
  }
  process.exit(1)
}

async function isEmptyDir(dir: string): Promise<boolean> {
  if (!existsSync(dir)) return true
  const entries = await readdir(dir)
  return entries.length === 0
}

function defaultAuthorFromEnv(): string | undefined {
  const fromEnv = process.env.npm_package_author_name?.trim()
  if (fromEnv) return fromEnv

  if (!commandExists("git")) return undefined
  const result = Bun.spawnSync(["git", "config", "user.name"], {
    stdout: "pipe",
    stderr: "pipe",
  })
  if (result.exitCode !== 0) return undefined
  const name = new TextDecoder().decode(result.stdout).trim()
  return name.length > 0 ? name : undefined
}

async function promptMissing(parsed: ParsedArgs): Promise<ParsedArgs> {
  const rl = createInterface({ input, output })
  try {
    let nameArg = parsed.nameArg
    let author = parsed.author

    if (!nameArg) {
      const answer = (await rl.question("Project name: ")).trim()
      if (!answer) {
        fail("Missing <name>", true)
      }
      nameArg = answer
    }

    if (!author) {
      const fallback = defaultAuthorFromEnv()
      const prompt = fallback ? `Author / npm scope [${fallback}]: ` : "Author / npm scope: "
      const answer = (await rl.question(prompt)).trim()
      author = answer || fallback || ""
      if (!author) {
        fail("Missing --author <author>", true)
      }
    }

    return { ...parsed, nameArg, author }
  } finally {
    rl.close()
  }
}

async function main(): Promise<void> {
  const enginesRange = await loadEnginesBunRange()
  const engineCheck = checkBunEngineSync(Bun.version, enginesRange)
  if (!engineCheck.ok) {
    fail(engineCheck.message)
  }

  const result = parseArgs(process.argv.slice(2))
  if (!result.ok) {
    fail(result.error, true)
  }

  if ("action" in result) {
    if (result.action === "help") {
      printUsage()
      process.exit(0)
    }
    if (result.action === "version") {
      await printVersion()
      process.exit(0)
    }
    await printAbout()
    process.exit(0)
  }

  let parsed = result.value

  if (result.incomplete) {
    const canPrompt = Boolean(process.stdin.isTTY) && !parsed.yes
    if (!canPrompt) {
      if (result.incomplete.missingName) {
        fail("Missing <name>", true)
      }
      fail("Missing --author <author>", true)
    }
    parsed = await promptMissing(parsed)
  }

  try {
    toNpmScope(parsed.author)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    fail(message, true)
  }

  let target: ReturnType<typeof resolveTarget>
  try {
    target = resolveTarget(process.cwd(), parsed.nameArg, { dir: parsed.dir })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    fail(message, true)
  }

  if (!(await isEmptyDir(target.targetDir)) && !parsed.force && !parsed.dryRun) {
    const label = target.inPlace ? "current directory" : `"${parsed.nameArg}"`
    fail(`${label} is not empty (pass --force to overwrite scaffold files)`)
  }

  try {
    await scaffold({
      name: target.name,
      author: parsed.author,
      targetDir: target.targetDir,
      description: parsed.description,
      license: parsed.license,
      email: parsed.email,
      noInstall: parsed.noInstall,
      noGit: parsed.noGit,
      force: parsed.force,
      verbose: parsed.verbose,
      dryRun: parsed.dryRun,
      template: parsed.template,
      withLicense: parsed.withLicense,
      withCi: parsed.withCi,
      withEditorconfig: parsed.withEditorconfig,
      withContributing: parsed.withContributing,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    fail(message)
  }

  if (parsed.dryRun) {
    return
  }

  const pkgName = scopedPackageName(parsed.author, target.name)
  if (target.inPlace) {
    console.log(`Created . (package name: ${pkgName})`)
  } else {
    console.log(
      `Created ${join(target.name)}${process.platform === "win32" ? "\\" : "/"} (${pkgName})`,
    )
  }
  if (!parsed.noInstall) {
    console.log("Ran bun install.")
  }
  if (!parsed.noGit) {
    console.log("Initialized git repo with initial commit.")
  }
  console.log("")
  console.log("Next:")
  if (!target.inPlace) {
    console.log(`  cd ${parsed.dir ? join(parsed.dir, target.name) : target.name}`)
  }
  console.log("  bun start")
  console.log("  bun dev")
  console.log("  bun build:exe")
}

if (import.meta.main) {
  await main()
}

export { main, fail }

#!/usr/bin/env bun

type Bump = "patch" | "minor" | "major"

function parseArgs(argv: string[]): { bump: Bump; yes: boolean } {
  let bump: Bump = "patch"
  let yes = false
  for (const arg of argv) {
    if (arg === "--yes" || arg === "-y") {
      yes = true
      continue
    }
    if (arg === "patch" || arg === "minor" || arg === "major") {
      bump = arg
      continue
    }
    if (arg.startsWith("--bump=")) {
      const value = arg.slice("--bump=".length)
      if (value === "patch" || value === "minor" || value === "major") {
        bump = value
        continue
      }
    }
    console.error(`Unknown argument: ${arg}`)
    process.exit(1)
  }
  return { bump, yes }
}

function run(cmd: string[], options: { inherit?: boolean } = {}): string {
  const result = Bun.spawnSync(cmd, {
    stdout: options.inherit ? "inherit" : "pipe",
    stderr: options.inherit ? "inherit" : "pipe",
  })
  if (result.exitCode !== 0) {
    const stderr = new TextDecoder().decode(result.stderr).trim()
    const stdout = new TextDecoder().decode(result.stdout).trim()
    throw new Error(`${cmd.join(" ")} failed: ${stderr || stdout || `exit ${result.exitCode}`}`)
  }
  return new TextDecoder().decode(result.stdout).trim()
}

async function readPackage(): Promise<{ name: string; version: string }> {
  return (await Bun.file("package.json").json()) as { name: string; version: string }
}

function latestVTagVersion(): string | null {
  const tagsOut = Bun.spawnSync(["git", "tag", "-l", "v*"], { stdout: "pipe", stderr: "pipe" })
  if (tagsOut.exitCode !== 0) return null
  const tags = new TextDecoder()
    .decode(tagsOut.stdout)
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean)
  const versions: string[] = []
  for (const tag of tags) {
    const match = tag.match(/^v(\d+\.\d+\.\d+)$/)
    if (match?.[1]) versions.push(match[1])
  }
  if (versions.length === 0) return null
  versions.sort((a, b) => {
    const pa = a.split(".").map(Number)
    const pb = b.split(".").map(Number)
    for (let i = 0; i < 3; i++) {
      const d = (pa[i] ?? 0) - (pb[i] ?? 0)
      if (d !== 0) return d
    }
    return 0
  })
  return versions[versions.length - 1] ?? null
}

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map(Number)
  const pb = b.split(".").map(Number)
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

const { bump, yes } = parseArgs(process.argv.slice(2))
const pkg = await readPackage()
console.log(`${pkg.name} release (${bump} bump)...`)

console.log("Checking for uncommitted changes...")
const status = run(["git", "status", "--porcelain"])
if (status.length > 0) {
  console.error(
    "Error: Uncommitted changes detected. Please commit or stash them before running the release script.",
  )
  process.exit(1)
}

let packageVersion = (await readPackage()).version
const latestTagVersion = latestVTagVersion()
if (latestTagVersion && compareSemver(packageVersion, latestTagVersion) < 0) {
  console.log(
    `package.json (${packageVersion}) is behind latest tag v${latestTagVersion} - syncing before bump...`,
  )
  run(["bun", "pm", "version", latestTagVersion, "--no-git-tag-version"], { inherit: true })
  run(["git", "add", "package.json"])
  run(["git", "commit", "-m", `chore: sync package.json to v${latestTagVersion}`])
  packageVersion = (await readPackage()).version
  console.log(`Synced package.json to ${packageVersion}`)
}

console.log(`Bumping version (${bump})...`)
const newVersionOutput = run(["bun", "pm", "version", bump])
const newVersionLine = newVersionOutput.split("\n").filter(Boolean).at(-1) ?? ""
const NEW_VERSION = newVersionLine.trim()
console.log(`Version bumped to ${NEW_VERSION}`)

const semver = NEW_VERSION.replace(/^v/, "")
const packageAfterBump = (await readPackage()).version
if (packageAfterBump !== semver) {
  console.error(
    `Error: package.json version (${packageAfterBump}) does not match tag ${NEW_VERSION}.`,
  )
  console.error("Fix package.json so it equals the release tag before publishing.")
  process.exit(1)
}

const remoteTag = Bun.spawnSync(
  ["git", "ls-remote", "--tags", "origin", `refs/tags/${NEW_VERSION}`],
  {
    stdout: "pipe",
    stderr: "pipe",
  },
)
const remoteOut = new TextDecoder().decode(remoteTag.stdout).trim()
if (remoteOut.length > 0) {
  console.error(
    `Error: tag ${NEW_VERSION} already exists on origin. Aborting to avoid overwriting a published release.`,
  )
  console.error(
    "Sync package.json to the latest published version, then re-run so the bump produces a new tag.",
  )
  process.exit(1)
}

console.log("Generating CHANGELOG.md...")
run(["bun", "run", "changelog"], { inherit: true })

console.log("Running prebuild + build:exe...")
run(["bun", "run", "build:exe"], { inherit: true })

console.log("Staging changelog and formatting updates...")
run(["git", "add", "."])

console.log("Amending version commit...")
run(["git", "commit", "--amend", "--no-edit"])

console.log(`Updating Git tag ${NEW_VERSION}...`)
run(["git", "tag", "-f", NEW_VERSION, "HEAD"])

console.log("Running final build:exe...")
run(["bun", "run", "build:exe"], { inherit: true })

console.log("")
console.log(`Release prepared for ${NEW_VERSION}.`)
console.log("")
console.log(`=== Release checklist (${NEW_VERSION}) ===`)
console.log(`[x] package.json version equals git tag ${NEW_VERSION} (${semver})`)
console.log("[ ] CHANGELOG.md looks good")
console.log("[ ] Smoke: bun start")
console.log(`[ ] Confirm tag ${NEW_VERSION} is new (not overwriting a published release)`)
console.log("======================================")
console.log("")

const isMilestone = bump === "minor" || bump === "major"
if (isMilestone && !yes) {
  const answer = prompt("Push commit + tags to origin now? [y/N]")
  if (!answer || !/^[Yy]/.test(answer)) {
    console.log("Skipped push. When ready:")
    console.log("  git push && git push --tags")
    process.exit(0)
  }
}

console.log("Pushing: git push && git push --tags")
run(["git", "push"], { inherit: true })
run(["git", "push", "--tags"], { inherit: true })
console.log("Done.")

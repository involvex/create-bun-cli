import { basename, join, resolve } from "node:path"

export type ResolvedTarget = {
  name: string
  targetDir: string
  inPlace: boolean
}

const RESERVED_NAMES = new Set([
  "node_modules",
  "favicon.ico",
  "con",
  "prn",
  "aux",
  "nul",
  "com1",
  "com2",
  "com3",
  "com4",
  "com5",
  "com6",
  "com7",
  "com8",
  "com9",
  "lpt1",
  "lpt2",
  "lpt3",
  "lpt4",
  "lpt5",
  "lpt6",
  "lpt7",
  "lpt8",
  "lpt9",
])

/** npm package name segment rules (scope or unscoped name). */
export function isValidPackageName(name: string): boolean {
  if (name.length === 0 || name.length > 214) return false
  if (name === "." || name === "..") return false
  if (name.startsWith(".") || name.startsWith("_")) return false
  if (/\s/.test(name)) return false
  if (name.includes("/") || name.includes("\\")) return false
  if (name !== name.toLowerCase()) return false
  if (RESERVED_NAMES.has(name)) return false
  // Letters, digits, hyphens, underscores, dots; must start with alphanumeric
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) return false
  return true
}

/** Normalize --author into an npm scope segment (no leading @). */
export function toNpmScope(author: string): string {
  const scope = author.trim().replace(/^@/, "").toLowerCase()
  if (!isValidPackageName(scope)) {
    throw new Error(
      `Invalid author "${author}": scope must be lowercase, not start with . or _, ` +
        `and must not contain spaces, /, or \\`,
    )
  }
  return scope
}

/** Package name as @scope/name, e.g. @involvex/my-cli. */
export function scopedPackageName(author: string, name: string): string {
  const scope = toNpmScope(author)
  if (!isValidPackageName(name)) {
    throw new Error(`Invalid name "${name}"`)
  }
  const full = `@${scope}/${name}`
  if (full.length > 214) {
    throw new Error(`Package name "${full}" exceeds 214 characters`)
  }
  return full
}

export type ResolveTargetOptions = {
  /** Parent directory for the project (from --dir). */
  dir?: string
}

/** Resolve CLI `<name>` (including `.`) to package name and target directory. */
export function resolveTarget(
  cwd: string,
  nameArg: string,
  options: ResolveTargetOptions = {},
): ResolvedTarget {
  const parentDir = options.dir !== undefined ? resolve(cwd, options.dir) : resolve(cwd)

  if (nameArg === ".") {
    const name = basename(parentDir)
    if (!isValidPackageName(name)) {
      throw new Error(
        `Invalid current directory name "${name}": must be a valid npm package name segment`,
      )
    }
    return { name, targetDir: parentDir, inPlace: true }
  }

  if (!isValidPackageName(nameArg)) {
    throw new Error(`Invalid name "${nameArg}": must be a valid npm package name segment`)
  }

  const targetDir = options.dir !== undefined ? join(parentDir, nameArg) : resolve(cwd, nameArg)

  return {
    name: nameArg,
    targetDir,
    inPlace: false,
  }
}

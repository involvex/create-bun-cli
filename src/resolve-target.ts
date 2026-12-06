import { basename, resolve } from "node:path"

export type ResolvedTarget = {
  name: string
  targetDir: string
  inPlace: boolean
}

export function isValidPackageName(name: string): boolean {
  if (name.length === 0) return false
  if (/\s/.test(name)) return false
  if (name.includes("/") || name.includes("\\")) return false
  if (name === "." || name === "..") return false
  return true
}

/** Normalize --author into an npm scope segment (no leading @). */
export function toNpmScope(author: string): string {
  const scope = author.trim().replace(/^@/, "").toLowerCase()
  if (!isValidPackageName(scope)) {
    throw new Error(`Invalid author "${author}": scope must not contain spaces, /, or \\`)
  }
  return scope
}

/** Package name as @scope/name, e.g. @involvex/my-cli. */
export function scopedPackageName(author: string, name: string): string {
  return `@${toNpmScope(author)}/${name}`
}

/** Resolve CLI `<name>` (including `.`) to package name and target directory. */
export function resolveTarget(cwd: string, nameArg: string): ResolvedTarget {
  if (nameArg === ".") {
    const name = basename(resolve(cwd))
    if (!isValidPackageName(name)) {
      throw new Error(`Invalid current directory name "${name}": must not contain spaces, /, or \\`)
    }
    return { name, targetDir: resolve(cwd), inPlace: true }
  }

  if (!isValidPackageName(nameArg)) {
    throw new Error(`Invalid name "${nameArg}": must not contain spaces, /, or \\`)
  }

  return {
    name: nameArg,
    targetDir: resolve(cwd, nameArg),
    inPlace: false,
  }
}

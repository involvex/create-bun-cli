import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

type PackageEngines = {
  engines?: {
    bun?: string
  }
}

function parseMinVersion(range: string): { major: number; minor: number; patch: number } | null {
  const match = range.trim().match(/^>=\s*(\d+)\.(\d+)\.(\d+)/)
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  }
}

function parseVersion(version: string): { major: number; minor: number; patch: number } | null {
  const match = version.trim().match(/^(\d+)\.(\d+)\.(\d+)/)
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  }
}

function isAtLeast(
  actual: { major: number; minor: number; patch: number },
  minimum: { major: number; minor: number; patch: number },
): boolean {
  if (actual.major !== minimum.major) return actual.major > minimum.major
  if (actual.minor !== minimum.minor) return actual.minor > minimum.minor
  return actual.patch >= minimum.patch
}

/** Sync check used at CLI startup. */
export function checkBunEngineSync(
  bunVersion: string,
  enginesRange: string,
): { ok: true } | { ok: false; message: string } {
  const minimum = parseMinVersion(enginesRange)
  if (!minimum) {
    return { ok: true }
  }
  const actual = parseVersion(bunVersion)
  if (!actual) {
    return {
      ok: false,
      message: `Unable to parse Bun version "${bunVersion}". This tool requires Bun ${enginesRange}.`,
    }
  }
  if (!isAtLeast(actual, minimum)) {
    return {
      ok: false,
      message: `Bun ${bunVersion} is too old. This tool requires Bun ${enginesRange}.`,
    }
  }
  return { ok: true }
}

export async function loadEnginesBunRange(): Promise<string> {
  const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "..", "package.json")
  const pkg = (await Bun.file(pkgPath).json()) as PackageEngines
  return pkg.engines?.bun ?? ">=1.3.0"
}

export function commandExists(cmd: string): boolean {
  return Bun.which(cmd) !== null
}

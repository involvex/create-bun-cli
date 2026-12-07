import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const tempDirs: string[] = []
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const E2E_TIMEOUT_MS = 90_000

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (dir) => {
      try {
        await rm(dir, { recursive: true, force: true })
      } catch {
        // Windows may still hold locks briefly after git/bun install
      }
    }),
  )
}, E2E_TIMEOUT_MS)

describe("e2e create-bun-cli", () => {
  test(
    "spawns CLI then runs generated --about and bun test",
    async () => {
      const root = await mkdtemp(join(tmpdir(), "create-bun-cli-e2e-"))
      tempDirs.push(root)

      const create = Bun.spawnSync(
        [
          "bun",
          "run",
          join(REPO_ROOT, "src", "index.ts"),
          "smoke-cli",
          "--author",
          "e2e",
          "--dir",
          root,
          "--yes",
          "--no-git",
        ],
        {
          cwd: REPO_ROOT,
          stdout: "pipe",
          stderr: "pipe",
        },
      )
      expect(create.exitCode).toBe(0)

      const targetDir = join(root, "smoke-cli")
      expect(await Bun.file(join(targetDir, "package.json")).exists()).toBe(true)

      const about = Bun.spawnSync(["bun", "run", "src/index.ts", "--about"], {
        cwd: targetDir,
        stdout: "pipe",
        stderr: "pipe",
      })
      expect(about.exitCode).toBe(0)
      const aboutOut = new TextDecoder().decode(about.stdout)
      expect(aboutOut).toContain("@e2e/smoke-cli v0.1.0")
      expect(aboutOut).toContain("Author: e2e")

      const tests = Bun.spawnSync(["bun", "test"], {
        cwd: targetDir,
        stdout: "pipe",
        stderr: "pipe",
      })
      expect(tests.exitCode).toBe(0)
    },
    E2E_TIMEOUT_MS,
  )
})

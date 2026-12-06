import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { scaffold } from "./scaffold.ts"

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe("scaffold", () => {
  test("writes package.json with name, author, main, bin, and scripts", async () => {
    const root = await mkdtemp(join(tmpdir(), "create-bun-cli-"))
    tempDirs.push(root)
    const targetDir = join(root, "my-cli")

    await scaffold({
      name: "my-cli",
      author: "involvex",
      targetDir,
    })

    const pkg = (await Bun.file(join(targetDir, "package.json")).json()) as {
      name: string
      author: string
      main: string
      module: string
      bin: Record<string, string>
      scripts: Record<string, string>
    }

    expect(pkg.name).toBe("my-cli")
    expect(pkg.author).toBe("involvex")
    expect(pkg.main).toBe("src/index.ts")
    expect(pkg.module).toBe("src/index.ts")
    expect(pkg.bin).toEqual({ "my-cli": "./dist/my-cli.exe" })
    expect(pkg.scripts.format).toBe("bun fmt")
    expect(pkg.scripts.lint).toBe("bun lint")
    expect(pkg.scripts.prebuild).toBe("bun run format && bun lint --fix && bun check")
    expect(pkg.scripts["build:exe"]).toBe(
      "bun run prebuild && bun compile --aot ./src/index.ts --outfile ./dist/my-cli",
    )
    expect(pkg.scripts.start).toBe("bun run src/index.ts")

    const entry = await Bun.file(join(targetDir, "src", "index.ts")).text()
    expect(entry).toContain("#!/usr/bin/env bun")
    expect(entry).toContain("my-cli")

    expect(await Bun.file(join(targetDir, "bunfig.toml")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, "tsconfig.json")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, ".gitignore")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, "README.md")).exists()).toBe(true)

    const bunfig = await Bun.file(join(targetDir, "bunfig.toml")).text()
    expect(bunfig).toContain("[lint]")
    expect(bunfig).toContain("[fmt]")

    const gitDir = Bun.file(join(targetDir, ".git", "HEAD"))
    expect(await gitDir.exists()).toBe(true)

    const log = Bun.spawnSync(["git", "log", "-1", "--pretty=%s"], {
      cwd: targetDir,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(log.exitCode).toBe(0)
    expect(new TextDecoder().decode(log.stdout).trim()).toBe("chore: initial commit for my-cli")

    const status = Bun.spawnSync(["git", "status", "--porcelain"], {
      cwd: targetDir,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(status.exitCode).toBe(0)
    expect(new TextDecoder().decode(status.stdout).trim()).toBe("")
  })
})

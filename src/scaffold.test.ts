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

    expect(pkg.name).toBe("@involvex/my-cli")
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
    expect(pkg.scripts.dev).toBe("bun --hot src/index.ts")
    expect(pkg.scripts.changelog).toContain("conventional-changelog")
    expect(pkg.scripts.release).toBe("powershell -File scripts/release.ps1")
    expect(pkg.scripts["release:minor"]).toContain("-Bump minor")
    expect(pkg.scripts["release:major"]).toContain("-Bump major")

    const entry = await Bun.file(join(targetDir, "src", "index.ts")).text()
    expect(entry).toContain("#!/usr/bin/env bun")
    expect(entry).toContain("--help")
    expect(entry).toContain("--about")
    expect(entry).toContain("--version")
    expect(entry).toContain('import pkg from "../package.json" with { type: "json" }')

    const about = Bun.spawnSync(["bun", "run", "src/index.ts", "--about"], {
      cwd: targetDir,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(about.exitCode).toBe(0)
    const aboutOut = new TextDecoder().decode(about.stdout)
    expect(aboutOut).toContain("@involvex/my-cli v0.1.0")
    expect(aboutOut).toContain("Author: involvex")

    const version = Bun.spawnSync(["bun", "run", "src/index.ts", "--version"], {
      cwd: targetDir,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(version.exitCode).toBe(0)
    expect(new TextDecoder().decode(version.stdout).trim()).toBe("0.1.0")

    expect(await Bun.file(join(targetDir, "bunfig.toml")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, "tsconfig.json")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, ".gitignore")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, "README.md")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, "CHANGELOG.md")).exists()).toBe(true)

    const releasePs1 = await Bun.file(join(targetDir, "scripts", "release.ps1")).text()
    expect(releasePs1).toContain("bun run changelog")
    expect(releasePs1).toContain("bun run build:exe")
    expect(releasePs1).toContain("git push --tags")

    const bunfig = await Bun.file(join(targetDir, "bunfig.toml")).text()
    expect(bunfig).toContain("[lint]")
    expect(bunfig).toContain("[fmt]")

    expect(await Bun.file(join(targetDir, "bun.lock")).exists()).toBe(true)
    expect(
      await Bun.file(join(targetDir, "node_modules", "@types", "bun", "package.json")).exists(),
    ).toBe(true)

    const gitDir = Bun.file(join(targetDir, ".git", "HEAD"))
    expect(await gitDir.exists()).toBe(true)

    const log = Bun.spawnSync(["git", "log", "-1", "--pretty=%s"], {
      cwd: targetDir,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(log.exitCode).toBe(0)
    expect(new TextDecoder().decode(log.stdout).trim()).toBe(
      "chore: initial commit for @involvex/my-cli",
    )

    const status = Bun.spawnSync(["git", "status", "--porcelain"], {
      cwd: targetDir,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(status.exitCode).toBe(0)
    expect(new TextDecoder().decode(status.stdout).trim()).toBe("")
  })
})

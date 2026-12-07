import { afterEach, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { compiledBinPath, packageJsonContent, scaffold } from "./scaffold.ts"

const tempDirs: string[] = []
const INSTALL_TIMEOUT_MS = 60_000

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
}, INSTALL_TIMEOUT_MS)

async function tempRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "create-bun-cli-"))
  tempDirs.push(root)
  return root
}

type PkgShape = {
  name?: string
  author?: string
  main?: string
  module?: string
  description?: string
  license?: string
  bin?: Record<string, string>
  scripts?: Record<string, string>
}

describe("compiledBinPath", () => {
  test("uses .exe on win32 and bare name elsewhere", () => {
    expect(compiledBinPath("my-cli", "win32")).toBe("./dist/my-cli.exe")
    expect(compiledBinPath("my-cli", "linux")).toBe("./dist/my-cli")
    expect(compiledBinPath("my-cli", "darwin")).toBe("./dist/my-cli")
  })
})

describe("packageJsonContent", () => {
  test("matches bin path to platform and uses bun check --no-script", () => {
    const pkg = JSON.parse(
      packageJsonContent({ name: "my-cli", author: "involvex", platform: "linux" }),
    ) as PkgShape
    expect(pkg.bin).toEqual({ "my-cli": "./dist/my-cli" })
    expect(pkg.scripts?.check).toBe("bun check --no-script")
    expect(pkg.scripts?.test).toBe("bun test")
    expect(pkg.scripts?.prebuild).toBe(
      "bun run format && bun lint --fix && bun test && bun check --no-script",
    )
    expect(pkg.scripts?.release).toBe("bun run scripts/release.ts")
    expect(pkg.scripts?.["build:exe"]).toContain("--outfile ./dist/my-cli")

    const win = JSON.parse(
      packageJsonContent({ name: "my-cli", author: "involvex", platform: "win32" }),
    ) as PkgShape
    expect(win.bin).toEqual({ "my-cli": "./dist/my-cli.exe" })
  })

  test("threads description and license", () => {
    const pkg = JSON.parse(
      packageJsonContent({
        name: "my-cli",
        author: "involvex",
        description: "Demo CLI",
        license: "MIT",
        platform: "linux",
      }),
    ) as PkgShape
    expect(pkg.description).toBe("Demo CLI")
    expect(pkg.license).toBe("MIT")
  })

  test("publishable template drops private and adds publishConfig", () => {
    const pkg = JSON.parse(
      packageJsonContent({
        name: "my-cli",
        author: "involvex",
        platform: "linux",
        features: {
          template: "publishable",
          withTests: true,
          withLicense: true,
          withCi: false,
          withEditorconfig: false,
          withContributing: false,
          publishable: true,
          license: "MIT",
        },
      }),
    ) as PkgShape & { private?: boolean; publishConfig?: { access: string }; files?: string[] }
    expect(pkg.private).toBeUndefined()
    expect(pkg.publishConfig).toEqual({ access: "public" })
    expect(pkg.files).toEqual(["src", "LICENSE", "README.md"])
    expect(pkg.scripts?.prepublishOnly).toContain("bun test")
    expect(pkg.license).toBe("MIT")
  })
})

describe("scaffold package.json and scripts", () => {
  test(
    "writes package.json with name, author, main, bin, and scripts",
    async () => {
      const root = await tempRoot()
      const targetDir = join(root, "my-cli")

      await scaffold({
        name: "my-cli",
        author: "involvex",
        targetDir,
        platform: "win32",
        noGit: true,
        noInstall: true,
      })

      const pkg = (await Bun.file(join(targetDir, "package.json")).json()) as PkgShape

      expect(pkg.name).toBe("@involvex/my-cli")
      expect(pkg.author).toBe("involvex")
      expect(pkg.main).toBe("src/index.ts")
      expect(pkg.module).toBe("src/index.ts")
      expect(pkg.bin).toEqual({ "my-cli": "./dist/my-cli.exe" })
      expect(pkg.scripts?.format).toBe("bun fmt")
      expect(pkg.scripts?.lint).toBe("bun lint")
      expect(pkg.scripts?.check).toBe("bun check --no-script")
      expect(pkg.scripts?.test).toBe("bun test")
      expect(pkg.scripts?.prebuild).toBe(
        "bun run format && bun lint --fix && bun test && bun check --no-script",
      )
      expect(pkg.scripts?.["build:exe"]).toBe(
        "bun run prebuild && bun compile --aot ./src/index.ts --outfile ./dist/my-cli",
      )
      expect(pkg.scripts?.start).toBe("bun run src/index.ts")
      expect(pkg.scripts?.dev).toBe("bun --hot src/index.ts")
      expect(pkg.scripts?.changelog).toContain("conventional-changelog")
      expect(pkg.scripts?.release).toBe("bun run scripts/release.ts")
      expect(pkg.scripts?.["release:minor"]).toBe("bun run scripts/release.ts minor")
      expect(pkg.scripts?.["release:major"]).toBe("bun run scripts/release.ts major")
      expect(await Bun.file(join(targetDir, "src", "index.test.ts")).exists()).toBe(true)
      expect(await Bun.file(join(targetDir, "scripts", "release.ts")).exists()).toBe(true)
    },
    INSTALL_TIMEOUT_MS,
  )
})

describe("scaffold entry CLI", () => {
  test(
    "entry supports --about and --version",
    async () => {
      const root = await tempRoot()
      const targetDir = join(root, "my-cli")

      await scaffold({
        name: "my-cli",
        author: "involvex",
        targetDir,
        noGit: true,
        noInstall: true,
      })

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
    },
    INSTALL_TIMEOUT_MS,
  )
})

describe("scaffold files and install", () => {
  test(
    "writes config files, release script, bun.lock, and deps",
    async () => {
      const root = await tempRoot()
      const targetDir = join(root, "my-cli")

      await scaffold({
        name: "my-cli",
        author: "involvex",
        targetDir,
        noGit: true,
      })

      expect(await Bun.file(join(targetDir, "bunfig.toml")).exists()).toBe(true)
      expect(await Bun.file(join(targetDir, "tsconfig.json")).exists()).toBe(true)
      expect(await Bun.file(join(targetDir, ".gitignore")).exists()).toBe(true)
      expect(await Bun.file(join(targetDir, "README.md")).exists()).toBe(true)
      expect(await Bun.file(join(targetDir, "CHANGELOG.md")).exists()).toBe(true)

      const releaseTs = await Bun.file(join(targetDir, "scripts", "release.ts")).text()
      expect(releaseTs).toContain('"changelog"')
      expect(releaseTs).toContain("build:exe")
      expect(releaseTs).toContain("git")
      expect(releaseTs).toContain("push")
      expect(releaseTs).toContain("--tags")

      const releasePs1 = await Bun.file(join(targetDir, "scripts", "release.ps1")).text()
      expect(releasePs1).toContain("bun run scripts/release.ts")

      const bunfig = await Bun.file(join(targetDir, "bunfig.toml")).text()
      expect(bunfig).toContain("[lint]")
      expect(bunfig).toContain("[fmt]")

      expect(await Bun.file(join(targetDir, "bun.lock")).exists()).toBe(true)
      expect(
        await Bun.file(join(targetDir, "node_modules", "@types", "bun", "package.json")).exists(),
      ).toBe(true)

      const generatedTest = Bun.spawnSync(["bun", "test"], {
        cwd: targetDir,
        stdout: "pipe",
        stderr: "pipe",
      })
      expect(generatedTest.exitCode).toBe(0)
    },
    INSTALL_TIMEOUT_MS,
  )
})

describe("scaffold git", () => {
  test(
    "initializes git on main with an initial commit",
    async () => {
      const root = await tempRoot()
      const targetDir = join(root, "my-cli")

      await scaffold({
        name: "my-cli",
        author: "involvex",
        targetDir,
        noInstall: true,
      })

      const gitDir = Bun.file(join(targetDir, ".git", "HEAD"))
      expect(await gitDir.exists()).toBe(true)
      const head = await gitDir.text()
      expect(head).toContain("refs/heads/main")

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
    },
    INSTALL_TIMEOUT_MS,
  )
})

describe("scaffold force and escape hatches", () => {
  test("backs up existing files with --force", async () => {
    const root = await tempRoot()
    const targetDir = join(root, "my-cli")
    await mkdir(join(targetDir, "src"), { recursive: true })
    await writeFile(join(targetDir, "package.json"), '{"name":"old"}\n')

    await scaffold({
      name: "my-cli",
      author: "involvex",
      targetDir,
      force: true,
      noInstall: true,
      noGit: true,
    })

    expect(await Bun.file(join(targetDir, "package.json.bak")).exists()).toBe(true)
    const bak = await Bun.file(join(targetDir, "package.json.bak")).text()
    expect(bak).toContain('"name":"old"')
    const pkg = (await Bun.file(join(targetDir, "package.json")).json()) as PkgShape
    expect(pkg.name).toBe("@involvex/my-cli")
  })

  test("skips install and git when requested", async () => {
    const root = await tempRoot()
    const targetDir = join(root, "my-cli")

    await scaffold({
      name: "my-cli",
      author: "involvex",
      targetDir,
      noInstall: true,
      noGit: true,
    })

    expect(await Bun.file(join(targetDir, "package.json")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, "bun.lock")).exists()).toBe(false)
    expect(await Bun.file(join(targetDir, ".git", "HEAD")).exists()).toBe(false)
  })

  test("dry-run writes nothing", async () => {
    const root = await tempRoot()
    const targetDir = join(root, "my-cli")

    await scaffold({
      name: "my-cli",
      author: "involvex",
      targetDir,
      dryRun: true,
    })

    expect(await Bun.file(join(targetDir, "package.json")).exists()).toBe(false)
  })

  test("writes optional extras and publishable license", async () => {
    const root = await tempRoot()
    const targetDir = join(root, "my-cli")

    await scaffold({
      name: "my-cli",
      author: "involvex",
      targetDir,
      template: "publishable",
      withCi: true,
      withEditorconfig: true,
      withContributing: true,
      noInstall: true,
      noGit: true,
    })

    expect(await Bun.file(join(targetDir, "LICENSE")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, ".editorconfig")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, "CONTRIBUTING.md")).exists()).toBe(true)
    expect(await Bun.file(join(targetDir, ".github", "workflows", "ci.yml")).exists()).toBe(true)
    const license = await Bun.file(join(targetDir, "LICENSE")).text()
    expect(license).toContain("Copyright (c)")
    expect(license).toContain("involvex")
  })

  test("minimal template omits sample tests", async () => {
    const root = await tempRoot()
    const targetDir = join(root, "my-cli")

    await scaffold({
      name: "my-cli",
      author: "involvex",
      targetDir,
      template: "minimal",
      noInstall: true,
      noGit: true,
    })

    expect(await Bun.file(join(targetDir, "src", "index.test.ts")).exists()).toBe(false)
    const pkg = (await Bun.file(join(targetDir, "package.json")).json()) as PkgShape
    expect(pkg.scripts?.test).toBeUndefined()
    expect(pkg.scripts?.prebuild).toBe("bun run format && bun lint --fix && bun check --no-script")
  })
})

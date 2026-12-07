import { copyFile, mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { commandExists } from "./engines.ts"
import { type ResolvedFeatures, resolveFeatures, type TemplateKind } from "./presets.ts"
import { renderTemplateFile } from "./render.ts"
import { scopedPackageName } from "./resolve-target.ts"

const TEMPLATES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "templates")

export type ScaffoldOptions = {
  name: string
  author: string
  targetDir: string
  description?: string
  license?: string
  email?: string
  noInstall?: boolean
  noGit?: boolean
  force?: boolean
  verbose?: boolean
  dryRun?: boolean
  template?: TemplateKind
  withLicense?: boolean
  withCi?: boolean
  withEditorconfig?: boolean
  withContributing?: boolean
  /** Override for tests; defaults to process.platform. */
  platform?: NodeJS.Platform
}

export function compiledBinName(
  name: string,
  platform: NodeJS.Platform = process.platform,
): string {
  return platform === "win32" ? `${name}.exe` : name
}

export function compiledBinPath(
  name: string,
  platform: NodeJS.Platform = process.platform,
): string {
  return `./dist/${compiledBinName(name, platform)}`
}

export function packageJsonContent(options: {
  name: string
  author: string
  description?: string
  license?: string
  platform?: NodeJS.Platform
  features?: ResolvedFeatures
}): string {
  const { name, author, description } = options
  const platform = options.platform ?? process.platform
  const features =
    options.features ??
    resolveFeatures({
      license: options.license,
    })
  const pkgName = scopedPackageName(author, name)
  const binPath = compiledBinPath(name, platform)
  const outfile = `./dist/${name}`

  const prebuildParts = ["bun run format", "bun lint --fix"]
  if (features.withTests) {
    prebuildParts.push("bun test")
  }
  prebuildParts.push("bun check --no-script")

  const scripts: Record<string, string> = {
    start: "bun run src/index.ts",
    dev: "bun --hot src/index.ts",
    format: "bun fmt",
    lint: "bun lint",
    check: "bun check --no-script",
    prebuild: prebuildParts.join(" && "),
    "build:exe": `bun run prebuild && bun compile --aot ./src/index.ts --outfile ${outfile}`,
    changelog: "conventional-changelog -p angular -i CHANGELOG.md -r 0",
    release: "bun run scripts/release.ts",
    "release:minor": "bun run scripts/release.ts minor",
    "release:major": "bun run scripts/release.ts major",
  }

  if (features.withTests) {
    scripts.test = "bun test"
  }

  if (features.publishable) {
    scripts.prepublishOnly = "bun run format && bun lint --fix && bun test && bun check --no-script"
  }

  const pkg: Record<string, unknown> = {
    name: pkgName,
    version: "0.1.0",
    description: description ?? `${pkgName} CLI`,
    author,
    type: "module",
    main: "src/index.ts",
    module: "src/index.ts",
    bin: {
      [name]: binPath,
    },
    scripts,
    devDependencies: {
      "@types/bun": "latest",
      "conventional-changelog": "^8.1.0",
      "conventional-changelog-angular": "^9.0.0",
    },
  }

  if (!features.publishable) {
    pkg.private = true
  } else {
    pkg.publishConfig = { access: "public" }
    pkg.files = ["src", "LICENSE", "README.md"]
  }

  if (features.license !== undefined) {
    pkg.license = features.license
  }

  return `${JSON.stringify(pkg, null, 2)}\n`
}

function logVerbose(verbose: boolean | undefined, message: string): void {
  if (verbose) {
    console.error(message)
  }
}

function runGit(cwd: string, args: string[]): { ok: boolean; message: string } {
  const result = Bun.spawnSync(["git", ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  })
  const stderr = new TextDecoder().decode(result.stderr).trim()
  const stdout = new TextDecoder().decode(result.stdout).trim()
  if (result.exitCode !== 0) {
    return {
      ok: false,
      message: `git ${args.join(" ")} failed: ${stderr || stdout || `exit ${result.exitCode}`}`,
    }
  }
  return { ok: true, message: stdout }
}

function bunInstall(targetDir: string): void {
  if (!commandExists("bun")) {
    throw new Error("bun was not found on PATH")
  }
  const result = Bun.spawnSync(["bun", "install"], {
    cwd: targetDir,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (result.exitCode !== 0) {
    throw new Error(`bun install failed (exit ${result.exitCode})`)
  }
}

async function pathExists(path: string): Promise<boolean> {
  return Bun.file(path).exists()
}

async function writeScaffoldFile(
  path: string,
  contents: string,
  options: { force?: boolean; verbose?: boolean },
): Promise<void> {
  const exists = await pathExists(path)
  if (exists) {
    if (!options.force) {
      throw new Error(`Refusing to overwrite existing file: ${path} (pass --force)`)
    }
    const backup = `${path}.bak`
    logVerbose(options.verbose, `backup ${path} -> ${backup}`)
    await copyFile(path, backup)
  }
  logVerbose(options.verbose, `write ${path}`)
  await Bun.write(path, contents)
}

export function plannedFiles(features: ResolvedFeatures): string[] {
  const files = [
    "package.json",
    "bunfig.toml",
    "tsconfig.json",
    ".gitignore",
    "README.md",
    "CHANGELOG.md",
    "src/index.ts",
    "scripts/release.ts",
    "scripts/release.ps1",
  ]
  if (features.withTests) {
    files.push("src/index.test.ts")
  }
  if (features.withLicense) {
    files.push("LICENSE")
  }
  if (features.withEditorconfig) {
    files.push(".editorconfig")
  }
  if (features.withContributing) {
    files.push("CONTRIBUTING.md")
  }
  if (features.withCi) {
    files.push(".github/workflows/ci.yml")
  }
  return files
}

function templateVars(options: {
  name: string
  author: string
  pkgName: string
  platform: NodeJS.Platform
}): Record<string, string> {
  return {
    name: options.name,
    author: options.author,
    pkgName: options.pkgName,
    compiledBin: compiledBinName(options.name, options.platform),
    year: String(new Date().getFullYear()),
  }
}

export async function scaffold(options: ScaffoldOptions): Promise<void> {
  const {
    name,
    author,
    targetDir,
    description,
    email,
    noInstall = false,
    noGit = false,
    force = false,
    verbose = false,
    dryRun = false,
  } = options
  const platform = options.platform ?? process.platform
  const features = resolveFeatures({
    template: options.template,
    withLicense: options.withLicense,
    withCi: options.withCi,
    withEditorconfig: options.withEditorconfig,
    withContributing: options.withContributing,
    license: options.license,
  })
  const pkgName = scopedPackageName(author, name)
  const vars = templateVars({ name, author, pkgName, platform })
  const pkgJson = packageJsonContent({
    name,
    author,
    description,
    license: features.license,
    platform,
    features,
  })

  if (dryRun) {
    console.log("Dry run — would create:")
    for (const file of plannedFiles(features)) {
      console.log(`  ${join(targetDir, file)}`)
    }
    console.log("")
    console.log("package.json:")
    console.log(pkgJson)
    return
  }

  if (!noInstall && !commandExists("bun")) {
    throw new Error("bun was not found on PATH")
  }
  if (!noGit && !commandExists("git")) {
    throw new Error("git was not found on PATH")
  }

  const srcDir = join(targetDir, "src")
  const scriptsDir = join(targetDir, "scripts")
  await mkdir(srcDir, { recursive: true })
  await mkdir(scriptsDir, { recursive: true })

  const files: Array<[string, string]> = [
    [join(targetDir, "package.json"), pkgJson],
    [
      join(targetDir, "bunfig.toml"),
      await renderTemplateFile(join(TEMPLATES_DIR, "bunfig.toml"), vars),
    ],
    [
      join(targetDir, "tsconfig.json"),
      await renderTemplateFile(join(TEMPLATES_DIR, "tsconfig.json"), vars),
    ],
    [
      join(targetDir, ".gitignore"),
      await renderTemplateFile(join(TEMPLATES_DIR, "gitignore"), vars),
    ],
    [
      join(targetDir, "README.md"),
      await renderTemplateFile(join(TEMPLATES_DIR, "README.md"), vars),
    ],
    [
      join(targetDir, "CHANGELOG.md"),
      await renderTemplateFile(join(TEMPLATES_DIR, "CHANGELOG.md"), vars),
    ],
    [
      join(srcDir, "index.ts"),
      await renderTemplateFile(join(TEMPLATES_DIR, "src", "index.ts"), vars),
    ],
    [
      join(scriptsDir, "release.ts"),
      await renderTemplateFile(join(TEMPLATES_DIR, "scripts", "release.ts"), vars),
    ],
    [
      join(scriptsDir, "release.ps1"),
      await renderTemplateFile(join(TEMPLATES_DIR, "scripts", "release.ps1"), vars),
    ],
  ]

  if (features.withTests) {
    files.push([
      join(srcDir, "index.test.ts"),
      await renderTemplateFile(join(TEMPLATES_DIR, "src", "index.test.ts"), vars),
    ])
  }

  if (features.withLicense) {
    files.push([
      join(targetDir, "LICENSE"),
      await renderTemplateFile(join(TEMPLATES_DIR, "extras", "LICENSE"), vars),
    ])
  }

  if (features.withEditorconfig) {
    files.push([
      join(targetDir, ".editorconfig"),
      await renderTemplateFile(join(TEMPLATES_DIR, "extras", "editorconfig"), vars),
    ])
  }

  if (features.withContributing) {
    files.push([
      join(targetDir, "CONTRIBUTING.md"),
      await renderTemplateFile(join(TEMPLATES_DIR, "extras", "CONTRIBUTING.md"), vars),
    ])
  }

  if (features.withCi) {
    const ciDir = join(targetDir, ".github", "workflows")
    await mkdir(ciDir, { recursive: true })
    files.push([
      join(ciDir, "ci.yml"),
      await renderTemplateFile(join(TEMPLATES_DIR, "extras", "github-ci.yml"), vars),
    ])
  }

  for (const [path, contents] of files) {
    await writeScaffoldFile(path, contents, { force, verbose })
  }

  if (!noInstall) {
    logVerbose(verbose, "bun install")
    bunInstall(targetDir)
  } else {
    logVerbose(verbose, "skip bun install (--no-install)")
  }

  if (!noGit) {
    logVerbose(verbose, "git init / commit")
    await gitSetup(targetDir, pkgName, author, email, verbose)
  } else {
    logVerbose(verbose, "skip git (--no-git)")
  }
}

async function gitSetup(
  targetDir: string,
  name: string,
  author: string,
  email: string | undefined,
  verbose: boolean | undefined,
): Promise<void> {
  const headPath = join(targetDir, ".git", "HEAD")
  const alreadyInitialized = await pathExists(headPath)

  if (!alreadyInitialized) {
    const init = runGit(targetDir, ["init", "-b", "main"])
    if (!init.ok) {
      console.error(`Warning: ${init.message}`)
      return
    }
    logVerbose(verbose, "git init -b main")
  } else {
    logVerbose(verbose, "git already initialized; skipping init")
  }

  const add = runGit(targetDir, ["-c", "core.safecrlf=false", "add", "."])
  if (!add.ok) {
    console.error(`Warning: ${add.message}`)
    return
  }

  const commitEmail = email ?? `${author}@users.noreply.local`
  const commit = runGit(targetDir, [
    "-c",
    `user.name=${author}`,
    "-c",
    `user.email=${commitEmail}`,
    "-c",
    "core.safecrlf=false",
    "commit",
    "-m",
    `chore: initial commit for ${name}`,
  ])
  if (!commit.ok) {
    console.error(`Warning: ${commit.message}`)
    return
  }
  logVerbose(verbose, "git commit created")
}

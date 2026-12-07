import { describe, expect, test } from "bun:test"

import { didYouMean, parseArgs } from "./parse-args.ts"

describe("didYouMean", () => {
  test("suggests close flags", () => {
    expect(didYouMean("--authr", ["--author", "--dir"])).toBe("--author")
  })

  test("returns undefined when too far", () => {
    expect(didYouMean("--zzzzzzzz", ["--author", "--dir"])).toBeUndefined()
  })
})

describe("parseArgs", () => {
  test("parses name and --author", () => {
    const result = parseArgs(["my-cli", "--author", "involvex"])
    expect(result.ok).toBe(true)
    if (result.ok && "value" in result) {
      expect(result.value).toMatchObject({
        nameArg: "my-cli",
        author: "involvex",
        dryRun: false,
        force: false,
        withLicense: false,
        withCi: false,
      })
    }
  })

  test("parses --author=value", () => {
    const result = parseArgs(["my-cli", "--author=involvex"])
    expect(result.ok).toBe(true)
    if (result.ok && "value" in result) {
      expect(result.value.author).toBe("involvex")
    }
  })

  test("treats --scope as --author", () => {
    const result = parseArgs(["my-cli", "--scope", "involvex"])
    expect(result.ok).toBe(true)
    if (result.ok && "value" in result) {
      expect(result.value.author).toBe("involvex")
    }
  })

  test("returns help/version/about actions", () => {
    expect(parseArgs(["--help"])).toEqual({ ok: true, action: "help" })
    expect(parseArgs(["-h"])).toEqual({ ok: true, action: "help" })
    expect(parseArgs(["--version"])).toEqual({ ok: true, action: "version" })
    expect(parseArgs(["-v"])).toEqual({ ok: true, action: "version" })
    expect(parseArgs(["--about"])).toEqual({ ok: true, action: "about" })
  })

  test("reports missing --author value", () => {
    expect(parseArgs(["my-cli", "--author"])).toEqual({
      ok: false,
      error: "--author requires a value",
    })
  })

  test("reports unknown options with suggestion", () => {
    const result = parseArgs(["my-cli", "--authr", "x"])
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain("Unknown option: --authr")
      expect(result.error).toContain("did you mean --author?")
    }
  })

  test("rejects extra positional args", () => {
    expect(parseArgs(["a", "b", "--author", "x"])).toEqual({
      ok: false,
      error: "Unexpected argument: b",
    })
  })

  test("marks incomplete when name/author missing", () => {
    const result = parseArgs(["--yes"])
    expect(result.ok).toBe(true)
    if (result.ok && "incomplete" in result) {
      expect(result.incomplete).toEqual({ missingName: true, missingAuthor: true })
      expect(result.value.yes).toBe(true)
    }
  })

  test("parses boolean and metadata flags", () => {
    const result = parseArgs([
      "my-cli",
      "--author",
      "demo",
      "--dir",
      "apps",
      "--description",
      "A demo",
      "--license",
      "MIT",
      "--email",
      "a@b.c",
      "--dry-run",
      "--force",
      "--verbose",
      "--no-install",
      "--no-git",
      "--template",
      "publishable",
      "--with-ci",
      "--with-editorconfig",
      "--with-contributing",
    ])
    expect(result.ok).toBe(true)
    if (result.ok && "value" in result) {
      expect(result.value).toMatchObject({
        nameArg: "my-cli",
        author: "demo",
        dir: "apps",
        description: "A demo",
        license: "MIT",
        email: "a@b.c",
        dryRun: true,
        force: true,
        verbose: true,
        noInstall: true,
        noGit: true,
        template: "publishable",
        withCi: true,
        withEditorconfig: true,
        withContributing: true,
      })
    }
  })

  test("treats --overwrite as --force", () => {
    const result = parseArgs(["my-cli", "--author", "x", "--overwrite"])
    expect(result.ok).toBe(true)
    if (result.ok && "value" in result) {
      expect(result.value.force).toBe(true)
    }
  })

  test("treats --publish as publishable template", () => {
    const result = parseArgs(["my-cli", "--author", "x", "--publish"])
    expect(result.ok).toBe(true)
    if (result.ok && "value" in result) {
      expect(result.value.template).toBe("publishable")
    }
  })

  test("rejects invalid --template", () => {
    const result = parseArgs(["my-cli", "--author", "x", "--template", "fancy"])
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain("Invalid --template")
    }
  })
})

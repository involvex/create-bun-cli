import { describe, expect, test } from "bun:test"
import { basename, join, resolve } from "node:path"

import {
  isValidPackageName,
  resolveTarget,
  scopedPackageName,
  toNpmScope,
} from "./resolve-target.ts"

describe("isValidPackageName", () => {
  const cases: Array<{ name: string; valid: boolean }> = [
    { name: "my-cli", valid: true },
    { name: "a", valid: true },
    { name: "foo.bar", valid: true },
    { name: "foo_bar", valid: true },
    { name: "", valid: false },
    { name: ".", valid: false },
    { name: "..", valid: false },
    { name: ".hidden", valid: false },
    { name: "_private", valid: false },
    { name: "HasCaps", valid: false },
    { name: "has space", valid: false },
    { name: "has/slash", valid: false },
    { name: "has\\backslash", valid: false },
    { name: "node_modules", valid: false },
    { name: "favicon.ico", valid: false },
    { name: "con", valid: false },
    { name: "-leading-dash", valid: false },
  ]

  for (const { name, valid } of cases) {
    test(`${JSON.stringify(name)} => ${valid}`, () => {
      expect(isValidPackageName(name)).toBe(valid)
    })
  }
})

describe("toNpmScope", () => {
  test("strips @ and lowercases", () => {
    expect(toNpmScope("Involvex")).toBe("involvex")
    expect(toNpmScope("@involvex")).toBe("involvex")
  })

  test("rejects invalid scopes", () => {
    expect(() => toNpmScope("Has Space")).toThrow(/Invalid author/)
    expect(() => toNpmScope(".bad")).toThrow(/Invalid author/)
  })
})

describe("scopedPackageName", () => {
  test("builds @scope/name", () => {
    expect(scopedPackageName("involvex", "my-cli")).toBe("@involvex/my-cli")
  })

  test("rejects overlong combined names", () => {
    const long = "a".repeat(210)
    expect(() => scopedPackageName("scope", long)).toThrow(/214/)
  })
})

describe("resolveTarget", () => {
  test("uses basename of cwd when name is .", () => {
    const cwd = resolve(join("repos", "my-tool"))
    const target = resolveTarget(cwd, ".")
    expect(target.name).toBe(basename(cwd))
    expect(target.name).toBe("my-tool")
    expect(target.inPlace).toBe(true)
    expect(target.targetDir).toBe(cwd)
  })

  test("creates a subdirectory for a normal name", () => {
    const cwd = resolve("repos")
    const target = resolveTarget(cwd, "demo-cli")
    expect(target.name).toBe("demo-cli")
    expect(target.inPlace).toBe(false)
    expect(target.targetDir).toBe(resolve(cwd, "demo-cli"))
  })

  test("nests under --dir", () => {
    const cwd = resolve("repos")
    const target = resolveTarget(cwd, "demo-cli", { dir: "apps" })
    expect(target.name).toBe("demo-cli")
    expect(target.targetDir).toBe(resolve(cwd, "apps", "demo-cli"))
    expect(target.inPlace).toBe(false)
  })

  test("uses --dir as target when name is .", () => {
    const cwd = resolve("repos")
    const target = resolveTarget(cwd, ".", { dir: "apps/my-tool" })
    expect(target.name).toBe("my-tool")
    expect(target.targetDir).toBe(resolve(cwd, "apps", "my-tool"))
    expect(target.inPlace).toBe(true)
  })

  test("rejects invalid package names", () => {
    expect(() => resolveTarget(resolve("bad name"), ".")).toThrow(/Invalid current directory name/)
    expect(() => resolveTarget(resolve("repos"), "HasCaps")).toThrow(/Invalid name/)
  })
})

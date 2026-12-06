import { describe, expect, test } from "bun:test"
import { basename, join, resolve } from "node:path"

import {
  isValidPackageName,
  resolveTarget,
  scopedPackageName,
  toNpmScope,
} from "./resolve-target.ts"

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

  test("rejects invalid package names", () => {
    expect(isValidPackageName(".")).toBe(false)
    expect(isValidPackageName("has space")).toBe(false)
    expect(() => resolveTarget(resolve("bad name"), ".")).toThrow(/Invalid current directory name/)
  })

  test("scopes package name with author", () => {
    expect(toNpmScope("Involvex")).toBe("involvex")
    expect(toNpmScope("@involvex")).toBe("involvex")
    expect(scopedPackageName("involvex", "my-cli")).toBe("@involvex/my-cli")
  })
})

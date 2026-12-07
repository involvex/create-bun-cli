import { describe, expect, test } from "bun:test"

import { checkBunEngineSync } from "./engines.ts"

describe("checkBunEngineSync", () => {
  test("accepts equal and newer versions", () => {
    expect(checkBunEngineSync("1.3.0", ">=1.3.0")).toEqual({ ok: true })
    expect(checkBunEngineSync("1.3.1", ">=1.3.0")).toEqual({ ok: true })
    expect(checkBunEngineSync("1.4.0", ">=1.3.0")).toEqual({ ok: true })
  })

  test("rejects older versions", () => {
    const result = checkBunEngineSync("1.2.9", ">=1.3.0")
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toContain("too old")
    }
  })
})

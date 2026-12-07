import { describe, expect, test } from "bun:test"

import { parseTemplate, resolveFeatures } from "./presets.ts"

describe("resolveFeatures", () => {
  test("defaults to standard with tests", () => {
    const features = resolveFeatures({})
    expect(features.template).toBe("standard")
    expect(features.withTests).toBe(true)
    expect(features.publishable).toBe(false)
    expect(features.withLicense).toBe(false)
  })

  test("minimal skips tests", () => {
    const features = resolveFeatures({ template: "minimal" })
    expect(features.withTests).toBe(false)
  })

  test("publishable enables license and publish flags", () => {
    const features = resolveFeatures({ template: "publishable" })
    expect(features.publishable).toBe(true)
    expect(features.withLicense).toBe(true)
    expect(features.license).toBe("MIT")
    expect(features.withTests).toBe(true)
  })

  test("explicit --license enables license file", () => {
    const features = resolveFeatures({ license: "Apache-2.0" })
    expect(features.withLicense).toBe(true)
    expect(features.license).toBe("Apache-2.0")
  })
})

describe("parseTemplate", () => {
  test("accepts known templates", () => {
    expect(parseTemplate("minimal")).toBe("minimal")
    expect(parseTemplate("standard")).toBe("standard")
    expect(parseTemplate("publishable")).toBe("publishable")
  })

  test("rejects unknown templates", () => {
    expect(() => parseTemplate("fancy")).toThrow(/Invalid --template/)
  })
})

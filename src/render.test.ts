import { describe, expect, test } from "bun:test"

import { renderTemplate } from "./render.ts"

describe("renderTemplate", () => {
  test("replaces known placeholders", () => {
    expect(renderTemplate("Hello {{name}} ({{pkgName}})", { name: "cli", pkgName: "@a/cli" })).toBe(
      "Hello cli (@a/cli)",
    )
  })

  test("unknown keys become empty", () => {
    expect(renderTemplate("x={{missing}}", {})).toBe("x=")
  })
})

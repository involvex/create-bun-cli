import { describe, expect, test } from "bun:test"

describe("{{name}}", () => {
  test("package metadata placeholders were rendered", () => {
    expect("{{pkgName}}").toStartWith("@")
    expect("{{name}}").toBeTruthy()
  })
})

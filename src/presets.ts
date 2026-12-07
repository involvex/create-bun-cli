export type TemplateKind = "minimal" | "standard" | "publishable"

export type ExtraFlags = {
  template?: TemplateKind
  withLicense?: boolean
  withCi?: boolean
  withEditorconfig?: boolean
  withContributing?: boolean
  /** Explicit --license value; also implies license field in package.json. */
  license?: string
}

export type ResolvedFeatures = {
  template: TemplateKind
  withTests: boolean
  withLicense: boolean
  withCi: boolean
  withEditorconfig: boolean
  withContributing: boolean
  publishable: boolean
  license: string | undefined
}

export function resolveFeatures(flags: ExtraFlags): ResolvedFeatures {
  const template = flags.template ?? "standard"
  const publishable = template === "publishable"
  const withTests = template !== "minimal"

  const withLicense = Boolean(flags.withLicense) || publishable || flags.license !== undefined
  const license = flags.license ?? (withLicense ? "MIT" : undefined)

  return {
    template,
    withTests,
    withLicense,
    withCi: Boolean(flags.withCi),
    withEditorconfig: Boolean(flags.withEditorconfig),
    withContributing: Boolean(flags.withContributing),
    publishable,
    license,
  }
}

export function parseTemplate(value: string): TemplateKind {
  if (value === "minimal" || value === "standard" || value === "publishable") {
    return value
  }
  throw new Error(`Invalid --template "${value}" (expected minimal, standard, or publishable)`)
}

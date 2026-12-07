/** Replace `{{key}}` placeholders. Unknown keys become empty strings. */
export function renderTemplate(source: string, vars: Record<string, string>): string {
  return source.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => vars[key] ?? "")
}

export async function loadTemplate(path: string): Promise<string> {
  return Bun.file(path).text()
}

export async function renderTemplateFile(
  path: string,
  vars: Record<string, string>,
): Promise<string> {
  const source = await loadTemplate(path)
  return renderTemplate(source, vars)
}

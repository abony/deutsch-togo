type ErrorRecord = Record<string, unknown>

function isRecord(value: unknown): value is ErrorRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function formatIssues(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((issue) => {
    if (!isRecord(issue) || typeof issue.message !== 'string') return []
    const path = Array.isArray(issue.path)
      ? issue.path.map(String).join('.')
      : ''
    return [`${path || 'request'}: ${issue.message}`]
  })
}

export async function edgeFunctionErrorMessage(error: unknown): Promise<string> {
  if (isRecord(error)) {
    const context = error.context
    if (context instanceof Response) {
      try {
        const body: unknown = await context.clone().json()
        if (isRecord(body)) {
          const message = typeof body.error === 'string' && body.error.trim()
            ? body.error.trim()
            : ''
          const issues = formatIssues(body.issues)
          if (message || issues.length) {
            return [message, ...issues].filter(Boolean).join('\n')
          }
        }
      } catch {
        // The response may not contain JSON; use the SDK error message below.
      }
    }
    if (typeof error.message === 'string' && error.message.trim()) return error.message.trim()
  }
  return error instanceof Error ? error.message : String(error)
}

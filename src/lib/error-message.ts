export function getErrorMessage(reason: unknown): string {
  if (reason instanceof Error) return reason.message
  if (reason && typeof reason === 'object') {
    const error = reason as Record<string, unknown>
    const parts = [
      typeof error.message === 'string' ? error.message : '',
      typeof error.details === 'string' ? `Details: ${error.details}` : '',
      typeof error.hint === 'string' ? `Hint: ${error.hint}` : '',
      typeof error.code === 'string' ? `Code: ${error.code}` : '',
    ].filter(Boolean)
    return parts.length ? parts.join(' ') : 'Unbekannter Fehler ohne Fehlermeldung.'
  }
  return String(reason)
}

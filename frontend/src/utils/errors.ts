// Anything can be thrown in JavaScript, so turn it into a readable message
export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
// Simple unique ids for chat messages.
// (crypto.randomUUID only works on https/localhost, so we avoid it.)
let counter = 0

export function nextId(prefix = 'id'): string {
  counter += 1
  return `${prefix}-${Date.now()}-${counter}`
}

// { status: 'pending', owner: undefined } → "?status=pending"
export function toQueryString(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== '',
  )
  return entries.length > 0 ? `?${new URLSearchParams(entries)}` : ''
}
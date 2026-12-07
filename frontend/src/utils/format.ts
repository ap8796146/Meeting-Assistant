// 229.7 → "03:49"
export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// Backend sends UTC ("...Z") → show in the user's local time
export function formatDateTime(iso: string | null): string {
  if (!iso) return ''
  const hasTimezone = /(Z|[+-]\d{2}:\d{2})$/.test(iso)
  const date = new Date(hasTimezone ? iso : `${iso}Z`)
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

// Today's date as YYYY-MM-DD in local time (for <input type="date">)
export function todayISO(): string {
  return new Date().toLocaleDateString('en-CA')
}

// 9155033 → "8.7 MB"
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

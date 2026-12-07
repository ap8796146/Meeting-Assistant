import type { TranscriptSegment } from '@/types/api'

function isSegment(value: unknown): value is TranscriptSegment {
  return typeof value === 'object' && value !== null && 'start' in value && 'text' in value
}

// Meeting.transcript_json is a JSON *string* → safe list of segments ([] if empty or broken)
export function parseTranscript(json: string | null): TranscriptSegment[] {
  if (!json) return []
  try {
    const data: unknown = JSON.parse(json)
    return Array.isArray(data) ? data.filter(isSegment) : []
  } catch {
    return []
  }
}

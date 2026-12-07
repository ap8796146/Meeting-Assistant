import type { MeetingStatus } from '@/types/api'

export const PROCESSING_STATUSES: readonly MeetingStatus[] = [
  'uploaded',
  'queued',
  'transcribing',
  'extracting',
  'indexing',
]

export const STATUS_LABELS: Record<MeetingStatus, string> = {
  uploaded: 'Waiting',
  queued: 'Queued',
  transcribing: 'Transcribing',
  extracting: 'Finding tasks',
  indexing: 'Indexing',
  done: 'Done',
  failed: 'Failed',
}

const WORKING_STYLE = 'bg-amber-50 text-amber-700 ring-amber-200'

export const STATUS_STYLES: Record<MeetingStatus, string> = {
  uploaded: WORKING_STYLE,
  queued: WORKING_STYLE,
  transcribing: WORKING_STYLE,
  extracting: WORKING_STYLE,
  indexing: WORKING_STYLE,
  done: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  failed: 'bg-red-50 text-red-700 ring-red-200',
}

// The three visible pipeline stages shown as a progress bar on a meeting card
export const PIPELINE_STEPS = [
  { status: 'transcribing', label: 'Transcribe' },
  { status: 'extracting', label: 'Extract' },
  { status: 'indexing', label: 'Index' },
] as const satisfies readonly { status: MeetingStatus; label: string }[]

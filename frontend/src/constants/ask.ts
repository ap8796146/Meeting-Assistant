import type { AskModeOption } from '@/types/api'

export const SUGGESTED_QUESTIONS = [
  'Summarize this meeting',
  'What was the conclusion?',
  'What problems were discussed?',
  'Who is working on what?',
] as const

export const ASK_MODES = [
  { id: 'auto', label: 'Auto' },
  { id: 'whole', label: 'Whole meeting' },
  { id: 'search', label: 'Search' },
] as const satisfies readonly { id: AskModeOption; label: string }[]

export const THINKING_TEXT = 'Thinking… this can take 10–60 seconds on CPU.'

export const ALL_MEETINGS = 'all'

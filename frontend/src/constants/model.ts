export const MODEL_STATS_POLL_MS = 5_000 // refresh the call stats every 5 s

// What each kind of AI call is, in plain words
export const CALL_KIND_LABELS: Record<string, string> = {
  answer: 'Ask · search',
  whole_meeting: 'Ask · whole meeting',
  extract: 'Summary & tasks',
  embed: 'Embeddings',
  rewrite: 'Follow-up rewrite',
  document_answer: 'Document · answer',
  document_edit: 'Document · edits',
}

export const CALL_KIND_STYLES: Record<string, string> = {
  answer: 'bg-indigo-50 text-indigo-700',
  whole_meeting: 'bg-violet-50 text-violet-700',
  extract: 'bg-amber-50 text-amber-700',
  embed: 'bg-slate-100 text-slate-600',
  rewrite: 'bg-rose-50 text-rose-700',
  document_answer: 'bg-sky-50 text-sky-700',
  document_edit: 'bg-emerald-50 text-emerald-700',
}

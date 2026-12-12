import type { DocAction, DocChangeOp, DocKind } from '@/types/documents'

export const ACCEPTED_DOCUMENTS = '.pdf,.docx,.xlsx,.csv,.txt,.md'

export const DOC_ACTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'answer', label: 'Ask' },
  { id: 'edit', label: 'Suggest edits' },
] as const satisfies readonly { id: DocAction; label: string }[]

export const DOC_KIND_LABELS: Record<DocKind, string> = {
  pdf: 'PDF',
  docx: 'Word',
  xlsx: 'Excel',
  csv: 'CSV',
  txt: 'Text',
  md: 'Markdown',
}

export const CHANGE_OP_LABELS: Record<DocChangeOp, string> = {
  replace: 'Change',
  insert_after: 'Add',
  delete: 'Remove',
}

export const CHANGE_OP_STYLES: Record<DocChangeOp, string> = {
  replace: 'bg-amber-50 text-amber-700 ring-amber-200',
  insert_after: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  delete: 'bg-red-50 text-red-700 ring-red-200',
}

export const DOC_THINKING_TEXT =
  'Reading the document and the meeting… long documents can take several minutes on CPU.'

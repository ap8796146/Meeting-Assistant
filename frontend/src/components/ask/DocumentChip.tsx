import { FileText, X } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { DOC_ACTIONS, DOC_KIND_LABELS } from '@/constants/documents'
import type { ChatDocument, DocAction } from '@/types/documents'

interface DocumentChipProps {
  doc: ChatDocument
  action: DocAction
  meetingSelected: boolean
  onActionChange: (action: DocAction) => void
  onRemove: () => void
}

export function DocumentChip({ doc, action, meetingSelected, onActionChange, onRemove }: DocumentChipProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3">
      <span className="inline-flex max-w-full min-w-0 items-center gap-2 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-sm text-slate-700">
        <FileText className="h-4 w-4 shrink-0 text-sky-600" />
        <span className="truncate font-medium">{doc.filename}</span>
        <span className="shrink-0 text-xs text-slate-400">
          {DOC_KIND_LABELS[doc.kind]} · {doc.block_count} blocks
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove document"
          className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </span>

      <SegmentedControl options={DOC_ACTIONS} value={action} onChange={onActionChange} />

      {!meetingSelected && (
        <span className="text-xs text-amber-700">Tip: pick one meeting in “Search in” to relate the document to it.</span>
      )}
      {doc.kind === 'pdf' && <span className="text-xs text-slate-500">Edited PDFs are returned as Word (.docx).</span>}
    </div>
  )
}

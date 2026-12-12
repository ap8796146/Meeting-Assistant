import { useState } from 'react'
import { Check, Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { api } from '@/services/api'
import type { ApplyResponse, DocEditsResponse } from '@/types/documents'
import { getErrorMessage } from '@/utils/errors'
import { AssistantBubble } from './AssistantBubble'
import { ChangeCard } from './ChangeCard'
import { DocContextBadge } from './DocContextBadge'
import { RewrittenQuestion } from './RewrittenQuestion'

export function DocEditsBlock({ response }: { response: DocEditsResponse }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(response.changes.map((c) => c.id)))
  const [applying, setApplying] = useState(false)
  const [result, setResult] = useState<ApplyResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  function toggle(id: string) {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleApply() {
    setApplying(true)
    setError(null)
    try {
      setResult(await api.applyDocumentChanges(response.doc_id, Array.from(selected)))
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setApplying(false)
    }
  }

  const count = response.changes.length

  return (
    <AssistantBubble>
      <RewrittenQuestion text={response.rewritten_question} />
      <DocContextBadge fileName={response.document} meetingTitle={response.meeting_title} />

      <p className="text-base leading-7 text-slate-800">{response.summary}</p>
      <p className="mt-1 text-xs text-slate-400">
        {count} suggested {count === 1 ? 'change' : 'changes'} · {response.seconds}s
        {response.sections > 1 && ` · ${response.sections} sections`}
      </p>

      {count > 0 && (
        <>
          <div className="mt-4 space-y-2">
            {response.changes.map((change) => (
              <ChangeCard
                key={change.id}
                change={change}
                selected={selected.has(change.id)}
                disabled={result !== null}
                onToggle={() => toggle(change.id)}
              />
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {result ? (
              <>
                <a
                  href={result.download_url}
                  download={result.filename}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  <Download className="h-4 w-4" />
                  Download {result.filename}
                </a>
                <span className="text-xs text-slate-500">
                  {result.applied} {result.applied === 1 ? 'change' : 'changes'} applied
                </span>
              </>
            ) : (
              <Button onClick={() => void handleApply()} disabled={applying || selected.size === 0}>
                {applying ? <Spinner /> : <Check className="h-4 w-4" />}
                Apply {selected.size} selected
              </Button>
            )}
          </div>
        </>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </AssistantBubble>
  )
}

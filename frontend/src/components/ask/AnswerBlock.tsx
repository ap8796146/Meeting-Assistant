import { useState } from 'react'
import { FileText } from 'lucide-react'
import type { AskResponse } from '@/types/api'
import { AnswerText } from './AnswerText'
import { AssistantBubble } from './AssistantBubble'
import { RewrittenQuestion } from './RewrittenQuestion'
import { SourceList } from './SourceList'

interface AnswerBlockProps {
  response: AskResponse
  idPrefix: string
}

export function AnswerBlock({ response, idPrefix }: AnswerBlockProps) {
  const [activeSource, setActiveSource] = useState<number | null>(null)
  const wholeMeeting = response.mode === 'whole_meeting'

  function handleCite(sourceNumber: number) {
    setActiveSource(sourceNumber)
    requestAnimationFrame(() => {
      document
        .getElementById(`${idPrefix}-source-${sourceNumber}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  return (
    <AssistantBubble>
      <RewrittenQuestion text={response.rewritten_question} />
      {wholeMeeting && (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
          <FileText className="h-3.5 w-3.5" />
          Based on the full meeting{response.scope_title ? `: ${response.scope_title}` : ''}
        </p>
      )}

      <AnswerText text={response.answer} onCite={handleCite} />

      <p className="mt-2 text-xs text-slate-400">
        Answered in {response.seconds}s
        {response.sources.length > 0 && ` · ${response.sources.length} sources searched`}
      </p>

      {response.sources.length > 0 && (
        <SourceList sources={response.sources} activeSource={activeSource} idPrefix={idPrefix} />
      )}
    </AssistantBubble>
  )
}

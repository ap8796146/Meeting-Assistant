import { useState } from 'react'
import type { AskResponse } from '@/types/api'
import { AnswerText } from './AnswerText'
import { AssistantBubble } from './AssistantBubble'
import { SourceList } from './SourceList'

interface AnswerBlockProps {
  response: AskResponse
  idPrefix: string
}

export function AnswerBlock({ response, idPrefix }: AnswerBlockProps) {
  const [activeSource, setActiveSource] = useState<number | null>(null)

  function handleCite(sourceNumber: number) {
    setActiveSource(sourceNumber)
    // wait one frame so the card is highlighted/expanded, then scroll to it
    requestAnimationFrame(() => {
      document
        .getElementById(`${idPrefix}-source-${sourceNumber}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  return (
    <AssistantBubble>
      <AnswerText text={response.answer} onCite={handleCite} />
      <p className="mt-2 text-xs text-slate-400">
        Answered in {response.seconds}s · {response.sources.length} sources searched
      </p>
      <SourceList sources={response.sources} activeSource={activeSource} idPrefix={idPrefix} />
    </AssistantBubble>
  )
}

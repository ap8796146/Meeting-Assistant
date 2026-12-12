import { TriangleAlert } from 'lucide-react'
import { Spinner } from '@/components/ui/Spinner'
import { THINKING_TEXT } from '@/constants/ask'
import type { ChatMessage } from '@/types/chat'
import { AnswerBlock } from './AnswerBlock'
import { AssistantBubble } from './AssistantBubble'
import { DocAnswerBlock } from './DocAnswerBlock'
import { DocEditsBlock } from './DocEditsBlock'
import { RewrittenQuestion } from './RewrittenQuestion'

// Chooses how to show an assistant message: thinking / error / not found / answer
export function AssistantMessage({ message }: { message: ChatMessage }) {
  if (message.pending) {
    return (
      <AssistantBubble tone="muted">
        <span className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner />
          {message.pendingText ?? THINKING_TEXT}
        </span>
      </AssistantBubble>
    )
  }

  if (message.error) {
    return (
      <AssistantBubble tone="error">
        <span className="flex items-start gap-2 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {message.error}
        </span>
      </AssistantBubble>
    )
  }

  const doc = message.docResponse
  if (doc) {
    return doc.type === 'edits' ? <DocEditsBlock response={doc} /> : <DocAnswerBlock response={doc} />
  }

  if (message.response && !message.response.found) {
    return (
      <AssistantBubble tone="muted">
        <RewrittenQuestion text={message.response.rewritten_question} />
        <p className="text-sm text-slate-600">{message.response.answer}</p>
        <p className="mt-1 text-xs text-slate-400">Checked in {message.response.seconds}s</p>
      </AssistantBubble>
    )
  }

  if (message.response) {
    return <AnswerBlock response={message.response} idPrefix={message.id} />
  }

  return null
}

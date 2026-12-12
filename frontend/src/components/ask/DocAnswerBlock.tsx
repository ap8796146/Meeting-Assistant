import type { DocAnswerResponse } from '@/types/documents'
import { AssistantBubble } from './AssistantBubble'
import { DocContextBadge } from './DocContextBadge'
import { RewrittenQuestion } from './RewrittenQuestion'

export function DocAnswerBlock({ response }: { response: DocAnswerResponse }) {
  return (
    <AssistantBubble tone={response.found ? 'default' : 'muted'}>
      <RewrittenQuestion text={response.rewritten_question} />
      <DocContextBadge fileName={response.document} meetingTitle={response.meeting_title} />
      <p className="text-base leading-7 whitespace-pre-wrap text-slate-800">{response.answer}</p>
      <p className="mt-2 text-xs text-slate-400">Answered in {response.seconds}s</p>
    </AssistantBubble>
  )
}

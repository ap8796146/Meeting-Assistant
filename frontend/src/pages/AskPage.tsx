import { useState } from 'react'
import { MessageSquarePlus } from 'lucide-react'
import { ChatInput } from '@/components/ask/ChatInput'
import { ChatWindow } from '@/components/ask/ChatWindow'
import { DocumentChip } from '@/components/ask/DocumentChip'
import { MeetingScopeSelect } from '@/components/ask/MeetingScopeSelect'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ASK_MODES } from '@/constants/ask'
import { useAsk } from '@/hooks/useAsk'
import { useChatDocument } from '@/hooks/useChatDocument'
import { useMeetings } from '@/hooks/useMeetings'
import type { AskModeOption } from '@/types/api'
import type { DocAction } from '@/types/documents'

export function AskPage() {
  const { meetings } = useMeetings()
  const { messages, busy, ask, clear } = useAsk()
  const { attachedDoc, uploading, error: docError, attach, remove } = useChatDocument()

  const [scope, setScope] = useState<number | null>(null) // null = all meetings
  const [mode, setMode] = useState<AskModeOption>('auto')
  const [docAction, setDocAction] = useState<DocAction>('auto')

  function handleAsk(question: string) {
    const doc = attachedDoc
      ? { docId: attachedDoc.doc_id, fileName: attachedDoc.filename, action: docAction }
      : null
    void ask(question, scope, mode, doc)
  }

  // New chat = forget the conversation AND the attached document
  function handleNewChat() {
    clear()
    remove()
    setDocAction('auto')
  }

  const showNewChat = messages.length > 0 || attachedDoc !== null

  return (
    <>
      <PageHeader
        title="Ask your meetings"
        description="Answers come only from your recordings — attach a document to compare or update it."
        actions={
          <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
            {!attachedDoc && (
              <div>
                <p className="mb-1.5 text-sm font-medium text-slate-700">Answer from</p>
                <SegmentedControl options={ASK_MODES} value={mode} onChange={setMode} />
              </div>
            )}
            <MeetingScopeSelect meetings={meetings} value={scope} onChange={setScope} />
            {showNewChat && (
              <Button variant="ghost" onClick={handleNewChat} disabled={busy}>
                <MessageSquarePlus className="h-4 w-4" />
                New chat
              </Button>
            )}
          </div>
        }
      />

      <div className="flex h-[calc(100vh-14rem)] min-h-[28rem] flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <ChatWindow messages={messages} onAsk={handleAsk} />

        {attachedDoc && (
          <DocumentChip
            doc={attachedDoc}
            action={docAction}
            meetingSelected={scope !== null}
            onActionChange={setDocAction}
            onRemove={remove}
          />
        )}
        {docError && <p className="border-t border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{docError}</p>}

        <ChatInput disabled={busy} attaching={uploading} onSend={handleAsk} onAttach={(file) => void attach(file)} />
      </div>
    </>
  )
}

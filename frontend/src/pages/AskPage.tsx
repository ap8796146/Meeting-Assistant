import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { ChatInput } from '@/components/ask/ChatInput'
import { ChatWindow } from '@/components/ask/ChatWindow'
import { MeetingScopeSelect } from '@/components/ask/MeetingScopeSelect'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ASK_MODES } from '@/constants/ask'
import { useAsk } from '@/hooks/useAsk'
import { useMeetings } from '@/hooks/useMeetings'
import type { AskModeOption } from '@/types/api'

export function AskPage() {
  const { meetings } = useMeetings()
  const { messages, busy, ask, clear } = useAsk()
  const [scope, setScope] = useState<number | null>(null) // null = all meetings
  const [mode, setMode] = useState<AskModeOption>('auto')

  const handleAsk = (question: string) => void ask(question, scope, mode)

  return (
    <>
      <PageHeader
        title="Ask your meetings"
        description="Answers come only from your recordings — with sources and timestamps."
        actions={
          <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-700">Answer from</p>
              <SegmentedControl options={ASK_MODES} value={mode} onChange={setMode} />
            </div>
            <MeetingScopeSelect meetings={meetings} value={scope} onChange={setScope} />
            {messages.length > 0 && (
              <Button variant="ghost" onClick={clear} disabled={busy}>
                <Trash2 className="h-4 w-4" />
                Clear
              </Button>
            )}
          </div>
        }
      />

      <div className="flex h-[calc(100vh-14rem)] min-h-[28rem] flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <ChatWindow messages={messages} onAsk={handleAsk} />
        <ChatInput disabled={busy} onSend={handleAsk} />
      </div>
    </>
  )
}

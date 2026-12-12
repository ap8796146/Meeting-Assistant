import { Paperclip, Sparkles } from 'lucide-react'
import type { ChatMessage } from '@/types/chat'
import { AssistantMessage } from './AssistantMessage'

export function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === 'user') {
    return (
      <div className="flex flex-col items-end gap-1">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2.5 text-base whitespace-pre-wrap text-white">
          {message.text}
        </div>
        {message.attachment && (
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Paperclip className="h-3 w-3" />
            {message.attachment}
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="max-w-[85%] min-w-0 flex-1">
        <AssistantMessage message={message} />
      </div>
    </div>
  )
}

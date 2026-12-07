import { useEffect, useRef } from 'react'
import type { ChatMessage } from '@/types/chat'
import { MessageBubble } from './MessageBubble'
import { SuggestedQuestions } from './SuggestedQuestions'

interface ChatWindowProps {
  messages: ChatMessage[]
  onAsk: (question: string) => void
}

export function ChatWindow({ messages, onAsk }: ChatWindowProps) {
  const endRef = useRef<HTMLDivElement>(null)

  // Scroll to the newest message whenever the list changes
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  if (messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8">
        <SuggestedQuestions onPick={onAsk} />
      </div>
    )
  }

  return (
    <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
      <div ref={endRef} />
    </div>
  )
}

import { useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { SendHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface ChatInputProps {
  disabled: boolean
  onSend: (question: string) => void
}

export function ChatInput({ disabled, onSend }: ChatInputProps) {
  const [text, setText] = useState('')

  function send() {
    const question = text.trim()
    if (!question || disabled) return
    onSend(question)
    setText('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send()
  }

  // Enter = send, Shift+Enter = new line
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-3 border-t border-slate-200 p-4">
      <textarea
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask about your meetings…  (Enter to send, Shift+Enter for a new line)"
        className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
      />
      <Button type="submit" size="lg" disabled={disabled || !text.trim()} aria-label="Send question">
        <SendHorizontal className="h-5 w-5" />
      </Button>
    </form>
  )
}

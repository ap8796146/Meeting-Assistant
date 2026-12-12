import { useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Paperclip, SendHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { CHAT_PLACEHOLDER } from '@/constants/ask'
import { ACCEPTED_DOCUMENTS } from '@/constants/documents'

interface ChatInputProps {
  disabled: boolean
  attaching: boolean
  onSend: (question: string) => void
  onAttach: (file: File) => void
}

export function ChatInput({ disabled, attaching, onSend, onAttach }: ChatInputProps) {
  const [text, setText] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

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
    <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-slate-200 p-4">
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPTED_DOCUMENTS}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onAttach(file)
          e.target.value = '' // allow choosing the same file again
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="lg"
        disabled={attaching}
        onClick={() => fileInput.current?.click()}
        aria-label="Attach a document"
        title="Attach a document (PDF, Word, Excel, CSV, TXT, MD)"
      >
        {attaching ? <Spinner /> : <Paperclip className="h-5 w-5" />}
      </Button>

      <textarea
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={CHAT_PLACEHOLDER}
        className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
      />
      <Button type="submit" size="lg" disabled={disabled || !text.trim()} aria-label="Send question">
        <SendHorizontal className="h-5 w-5" />
      </Button>
    </form>
  )
}

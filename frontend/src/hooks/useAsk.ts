import { useCallback, useState } from 'react'
import { api } from '@/services/api'
import type { AskModeOption } from '@/types/api'
import type { ChatMessage } from '@/types/chat'
import { getErrorMessage } from '@/utils/errors'
import { nextId } from '@/utils/id'

export function useAsk() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [busy, setBusy] = useState(false)

  const ask = useCallback(async (question: string, meetingId: number | null, mode: AskModeOption) => {
    const text = question.trim()
    if (!text) return

    const replyId = nextId('assistant')

    // 1. Show the question + a "thinking" placeholder right away
    setMessages((current) => [
      ...current,
      { id: nextId('user'), role: 'user', text },
      { id: replyId, role: 'assistant', text: '', pending: true },
    ])
    setBusy(true)

    try {
      // 2. Ask the backend (search → Qwen → answer with sources)
      const response = await api.ask(text, meetingId, mode)
      setMessages((current) =>
        current.map((m) => (m.id === replyId ? { ...m, text: response.answer, response, pending: false } : m)),
      )
    } catch (e) {
      // 3. Replace the placeholder with an error bubble
      setMessages((current) =>
        current.map((m) => (m.id === replyId ? { ...m, error: getErrorMessage(e), pending: false } : m)),
      )
    } finally {
      setBusy(false)
    }
  }, [])

  const clear = useCallback(() => setMessages([]), [])

  return { messages, busy, ask, clear }
}

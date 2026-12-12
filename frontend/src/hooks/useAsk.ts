import { useCallback, useEffect, useRef, useState } from 'react'
import { DOC_THINKING_TEXT } from '@/constants/documents'
import { api } from '@/services/api'
import type { AskModeOption } from '@/types/api'
import type { ChatMessage } from '@/types/chat'
import type { DocAction } from '@/types/documents'
import { toHistory } from '@/utils/chat'
import { getErrorMessage } from '@/utils/errors'
import { nextId } from '@/utils/id'

export interface AskDocumentOptions {
  docId: string
  fileName: string
  action: DocAction
}

export function useAsk() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [busy, setBusy] = useState(false)

  const messagesRef = useRef<ChatMessage[]>([])
  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const ask = useCallback(
    async (question: string, meetingId: number | null, mode: AskModeOption, doc: AskDocumentOptions | null = null) => {
      const text = question.trim()
      if (!text) return

      const history = toHistory(messagesRef.current)
      const replyId = nextId('assistant')

      setMessages((current) => [
        ...current,
        { id: nextId('user'), role: 'user', text, attachment: doc?.fileName },
        { id: replyId, role: 'assistant', text: '', pending: true, pendingText: doc ? DOC_THINKING_TEXT : undefined },
      ])
      setBusy(true)

      try {
        if (doc) {
          // Document attached → document endpoint (answer or suggested edits)
          const docResponse = await api.askDocument(doc.docId, {
            question: text,
            meeting_id: meetingId,
            action: doc.action,
            history,
          })
          const replyText = docResponse.type === 'answer' ? docResponse.answer : docResponse.summary
          setMessages((current) =>
            current.map((m) => (m.id === replyId ? { ...m, text: replyText, docResponse, pending: false } : m)),
          )
        } else {
          // No document → normal meeting question
          const response = await api.ask(text, meetingId, mode, history)
          setMessages((current) =>
            current.map((m) => (m.id === replyId ? { ...m, text: response.answer, response, pending: false } : m)),
          )
        }
      } catch (e) {
        setMessages((current) =>
          current.map((m) => (m.id === replyId ? { ...m, error: getErrorMessage(e), pending: false } : m)),
        )
      } finally {
        setBusy(false)
      }
    },
    [],
  )

  const clear = useCallback(() => setMessages([]), [])

  return { messages, busy, ask, clear }
}

import { CHAT_HISTORY_TURNS } from '@/constants/ask'
import type { ChatTurn } from '@/types/api'
import type { ChatMessage } from '@/types/chat'

// Finished messages → the short history the backend needs (oldest first)
export function toHistory(messages: ChatMessage[]): ChatTurn[] {
  return messages
    .filter((m) => !m.pending && !m.error && m.text.trim() !== '')
    .slice(-CHAT_HISTORY_TURNS)
    .map((m) => ({ role: m.role, content: m.text }))
}

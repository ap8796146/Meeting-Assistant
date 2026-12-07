import type { AskResponse } from '@/types/api'

export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  role: ChatRole
  text: string
  response?: AskResponse   // assistant answer from the backend
  error?: string           // assistant failed (e.g. Ollama off)
  pending?: boolean        // assistant still thinking
}

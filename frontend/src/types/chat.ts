import type { AskResponse } from '@/types/api'
import type { DocAskResponse } from '@/types/documents'

export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  role: ChatRole
  text: string
  attachment?: string            // user message: name of the attached document
  response?: AskResponse         // assistant: meeting answer
  docResponse?: DocAskResponse   // assistant: document answer or suggested edits
  error?: string
  pending?: boolean
  pendingText?: string           // custom "thinking" text
}

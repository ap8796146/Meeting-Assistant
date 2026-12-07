import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

type Tone = 'default' | 'muted' | 'error'

const TONE_CLASSES: Record<Tone, string> = {
  default: 'border border-slate-200 bg-white shadow-sm',
  muted: 'bg-slate-100',
  error: 'border border-red-200 bg-red-50 text-red-700',
}

interface AssistantBubbleProps {
  tone?: Tone
  children: ReactNode
}

export function AssistantBubble({ tone = 'default', children }: AssistantBubbleProps) {
  return <div className={cn('rounded-2xl rounded-tl-sm px-4 py-3', TONE_CLASSES[tone])}>{children}</div>
}

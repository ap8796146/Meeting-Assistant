import { useState } from 'react'
import { ChevronDown, Clock } from 'lucide-react'
import type { AskSource } from '@/types/api'
import { cn } from '@/utils/cn'

interface SourceCardProps {
  id: string
  source: AskSource
  active: boolean
}

export function SourceCard({ id, source, active }: SourceCardProps) {
  const [expanded, setExpanded] = useState(false)
  const open = expanded || active // a clicked citation always shows the full text

  return (
    <div
      id={id}
      className={cn(
        'rounded-xl border p-3 transition-colors',
        active ? 'border-indigo-300 bg-indigo-50/60 ring-2 ring-indigo-100' : 'border-slate-200 bg-slate-50',
      )}
    >
      <button type="button" onClick={() => setExpanded((v) => !v)} className="flex w-full items-center gap-2 text-left">
        <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-indigo-100 px-1 text-xs font-semibold text-indigo-700">
          {source.number}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{source.title}</span>
        <span className="flex items-center gap-1 font-mono text-xs text-indigo-600">
          <Clock className="h-3 w-3" />
          {source.time}
        </span>
        <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} />
      </button>

      <p className={cn('mt-2 text-sm leading-6 text-slate-600', !open && 'line-clamp-2')}>{source.text}</p>
      <p className="mt-1.5 text-xs text-slate-400">
        {source.meeting_date || 'No date'} · match {Math.round(source.score * 100)}%
      </p>
    </div>
  )
}

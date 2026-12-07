import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { AskSource } from '@/types/api'
import { cn } from '@/utils/cn'
import { SourceCard } from './SourceCard'

interface SourceListProps {
  sources: AskSource[]
  activeSource: number | null
  idPrefix: string
}

export function SourceList({ sources, activeSource, idPrefix }: SourceListProps) {
  const [showOthers, setShowOthers] = useState(false)

  // Cited sources first. If Qwen cited nothing, show all of them.
  const cited = sources.filter((s) => s.cited)
  const primary = cited.length > 0 ? cited : sources
  const others = cited.length > 0 ? sources.filter((s) => !s.cited) : []

  return (
    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
      <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Sources</p>

      {primary.map((source) => (
        <SourceCard
          key={source.number}
          id={`${idPrefix}-source-${source.number}`}
          source={source}
          active={source.number === activeSource}
        />
      ))}

      {others.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowOthers((v) => !v)}
            className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showOthers && 'rotate-180')} />
            {showOthers ? 'Hide' : 'Show'} {others.length} other {others.length === 1 ? 'match' : 'matches'}
          </button>
          {showOthers &&
            others.map((source) => (
              <SourceCard
                key={source.number}
                id={`${idPrefix}-source-${source.number}`}
                source={source}
                active={source.number === activeSource}
              />
            ))}
        </>
      )}
    </div>
  )
}

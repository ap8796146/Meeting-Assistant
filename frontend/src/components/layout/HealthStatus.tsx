import { useHealth } from '@/hooks/useHealth'
import { cn } from '@/utils/cn'

export function HealthStatus() {
  const health = useHealth()
  const online = health !== null

  return (
    <div className="rounded-xl bg-slate-800 p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-white">
        <span className={cn('h-2 w-2 rounded-full', online ? 'bg-emerald-400' : 'bg-red-400')} />
        {online ? 'AI engine online' : 'Backend offline'}
      </div>

      {health && (
        <dl className="mt-3 space-y-1.5 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-slate-400">Model</dt>
            <dd className="truncate text-slate-200">{health.llm_model}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-400">Embeddings</dt>
            <dd className="truncate text-slate-200">{health.embed_model}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-400">Indexed chunks</dt>
            <dd className="text-slate-200">{health.indexed_chunks}</dd>
          </div>
        </dl>
      )}
    </div>
  )
}

import { CALL_KIND_LABELS, CALL_KIND_STYLES } from '@/constants/model'
import type { LlmCall } from '@/types/model'
import { cn } from '@/utils/cn'
import { formatDateTime } from '@/utils/format'

// Recent AI calls, newest first; the bar shows each call's time relative to the slowest
export function CallsTable({ calls }: { calls: LlmCall[] }) {
  if (calls.length === 0) {
    return <p className="text-sm text-slate-500">No AI calls yet since the backend started. Ask a question to see one here.</p>
  }
  const slowest = Math.max(...calls.map((c) => c.seconds), 1)

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs tracking-wide text-slate-500 uppercase">
          <tr>
            <th className="py-2 pr-4 font-medium">When</th>
            <th className="py-2 pr-4 font-medium">Call</th>
            <th className="py-2 pr-4 text-right font-medium">Prompt tokens</th>
            <th className="py-2 pr-4 text-right font-medium">Output tokens</th>
            <th className="py-2 pr-4 font-medium">Time</th>
            <th className="py-2 text-right font-medium">Tok/s</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {calls.map((call) => (
            <tr key={`${call.at}-${call.kind}`}>
              <td className="py-2 pr-4 whitespace-nowrap text-slate-500">{formatDateTime(call.at)}</td>
              <td className="py-2 pr-4">
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
                    CALL_KIND_STYLES[call.kind] ?? 'bg-slate-100 text-slate-600',
                  )}
                >
                  {CALL_KIND_LABELS[call.kind] ?? call.kind}
                </span>
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">{call.prompt_tokens ?? '—'}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{call.output_tokens || '—'}</td>
              <td className="py-2 pr-4">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-24 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-indigo-500"
                      style={{ width: `${Math.max(4, (call.seconds / slowest) * 100)}%` }}
                    />
                  </div>
                  <span className="tabular-nums text-slate-700">{call.seconds}s</span>
                </div>
              </td>
              <td className="py-2 text-right tabular-nums">{call.total_tps ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

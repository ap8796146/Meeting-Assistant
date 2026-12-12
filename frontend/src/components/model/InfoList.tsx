import type { ReactNode } from 'react'

export interface InfoRow {
  label: string
  value: ReactNode
}

// Two-column "label → value" list; rows without a value are left out
export function InfoList({ rows }: { rows: InfoRow[] }) {
  const visible = rows.filter((row) => row.value !== null && row.value !== undefined && row.value !== '')
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {visible.map((row) => (
        <div key={row.label} className="flex justify-between gap-4 py-2">
          <dt className="text-slate-500">{row.label}</dt>
          <dd className="min-w-0 text-right font-medium break-words text-slate-900">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

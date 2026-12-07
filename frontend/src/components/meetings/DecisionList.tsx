import { Gavel } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { Decision } from '@/types/api'

export function DecisionList({ decisions }: { decisions: Decision[] }) {
  return (
    <Card title={`Decisions (${decisions.length})`}>
      {decisions.length === 0 ? (
        <p className="text-sm text-slate-500">No decisions were recorded.</p>
      ) : (
        <ul className="space-y-3">
          {decisions.map((decision) => (
            <li key={decision.id} className="flex items-start gap-3 text-sm text-slate-700">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                <Gavel className="h-3.5 w-3.5" />
              </span>
              <span className="pt-0.5">{decision.text}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

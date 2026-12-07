import { CircleCheck, Clock, Flag } from 'lucide-react'
import { StatCard } from '@/components/ui/StatCard'
import type { ActionItem } from '@/types/api'

export function TaskStats({ items }: { items: ActionItem[] }) {
  const pending = items.filter((i) => i.status === 'pending').length
  const done = items.filter((i) => i.status === 'done').length
  const urgent = items.filter((i) => i.status === 'pending' && i.priority === 'high').length

  return (
    <div className="mb-8 grid gap-4 sm:grid-cols-3">
      <StatCard label="Pending" value={pending} icon={Clock} tone="amber" />
      <StatCard label="Completed" value={done} icon={CircleCheck} tone="emerald" />
      <StatCard label="High priority open" value={urgent} icon={Flag} tone="red" />
    </div>
  )
}

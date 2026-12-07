import { CalendarDays, CircleCheck, Clock, TriangleAlert } from 'lucide-react'
import { StatCard } from '@/components/ui/StatCard'
import { PROCESSING_STATUSES } from '@/constants/status'
import type { Meeting } from '@/types/api'

export function MeetingStats({ meetings }: { meetings: Meeting[] }) {
  const processing = meetings.filter((m) => PROCESSING_STATUSES.includes(m.status)).length
  const done = meetings.filter((m) => m.status === 'done').length
  const failed = meetings.filter((m) => m.status === 'failed').length

  return (
    <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Total meetings" value={meetings.length} icon={CalendarDays} tone="indigo" />
      <StatCard label="Processing" value={processing} icon={Clock} tone="amber" />
      <StatCard label="Completed" value={done} icon={CircleCheck} tone="emerald" />
      <StatCard label="Failed" value={failed} icon={TriangleAlert} tone="red" />
    </div>
  )
}

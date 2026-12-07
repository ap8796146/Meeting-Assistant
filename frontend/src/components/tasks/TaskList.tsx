import type { ActionItem, ActionItemUpdate } from '@/types/api'
import { sortTasks } from '@/utils/tasks'
import { TaskRow } from './TaskRow'

interface TaskListProps {
  items: ActionItem[]
  emptyText: string
  meetingTitles?: Record<number, string>
  onUpdate: (item: ActionItem, changes: ActionItemUpdate) => void
}

export function TaskList({ items, emptyText, meetingTitles, onUpdate }: TaskListProps) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">{emptyText}</p>
  }

  return (
    <ul className="divide-y divide-slate-100">
      {sortTasks(items).map((item) => (
        <TaskRow
          key={item.id}
          item={item}
          meetingTitle={meetingTitles?.[item.meeting_id]}
          onUpdate={onUpdate}
        />
      ))}
    </ul>
  )
}

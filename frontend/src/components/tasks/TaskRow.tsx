import { useState } from 'react'
import { CalendarDays, Mic, Pencil, User } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import type { ActionItem, ActionItemUpdate } from '@/types/api'
import { cn } from '@/utils/cn'
import { PriorityBadge } from './PriorityBadge'
import { TaskEditForm } from './TaskEditForm'

interface TaskRowProps {
  item: ActionItem
  meetingTitle?: string
  onUpdate: (item: ActionItem, changes: ActionItemUpdate) => void
}

export function TaskRow({ item, meetingTitle, onUpdate }: TaskRowProps) {
  const [editing, setEditing] = useState(false)
  const done = item.status === 'done'

  if (editing) {
    return (
      <li className="py-3">
        <TaskEditForm
          item={item}
          onCancel={() => setEditing(false)}
          onSave={(changes) => {
            if (Object.keys(changes).length > 0) onUpdate(item, changes)
            setEditing(false)
          }}
        />
      </li>
    )
  }

  return (
    <li className="flex items-start gap-3 py-3">
      <Checkbox
        className="mt-0.5"
        checked={done}
        aria-label={done ? 'Mark as pending' : 'Mark as done'}
        onChange={(e) => onUpdate(item, { status: e.target.checked ? 'done' : 'pending' })}
      />

      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium', done ? 'text-slate-400 line-through' : 'text-slate-900')}>
          {item.task}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <User className="h-3.5 w-3.5" />
            {item.owner ?? 'Unassigned'}
          </span>
          <span className="flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />
            {item.deadline ?? 'No deadline'}
          </span>
          <PriorityBadge priority={item.priority} />
          {meetingTitle && (
            <span className="flex items-center gap-1">
              <Mic className="h-3.5 w-3.5" />
              {meetingTitle}
            </span>
          )}
        </div>
      </div>

      <Button variant="ghost" size="sm" aria-label="Edit task" onClick={() => setEditing(true)}>
        <Pencil className="h-4 w-4" />
      </Button>
    </li>
  )
}

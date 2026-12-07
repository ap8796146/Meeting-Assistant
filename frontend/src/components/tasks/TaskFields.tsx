import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { PRIORITIES, PRIORITY_LABELS } from '@/constants/priority'
import type { TaskDraft } from '@/types/tasks'
import { isPriority } from '@/utils/tasks'

interface TaskFieldsProps {
  draft: TaskDraft
  onChange: (draft: TaskDraft) => void
}

// The 4 inputs shared by "edit task" and "add task"
export function TaskFields({ draft, onChange }: TaskFieldsProps) {
  function set<K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) {
    onChange({ ...draft, [key]: value })
  }

  return (
    <div className="space-y-3">
      <Input
        autoFocus
        placeholder="What needs to be done?"
        value={draft.task}
        onChange={(e) => set('task', e.target.value)}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Input placeholder="Owner" value={draft.owner} onChange={(e) => set('owner', e.target.value)} />
        <Input
          placeholder="Deadline (YYYY-MM-DD)"
          value={draft.deadline}
          onChange={(e) => set('deadline', e.target.value)}
        />
        <Select
          value={draft.priority}
          onChange={(e) => {
            if (isPriority(e.target.value)) set('priority', e.target.value)
          }}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]} priority
            </option>
          ))}
        </Select>
      </div>
    </div>
  )
}

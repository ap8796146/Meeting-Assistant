import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import type { ActionItem, ActionItemUpdate } from '@/types/api'
import type { TaskDraft } from '@/types/tasks'
import { draftChanges, toDraft } from '@/utils/tasks'
import { TaskFields } from './TaskFields'

interface TaskEditFormProps {
  item: ActionItem
  onSave: (changes: ActionItemUpdate) => void
  onCancel: () => void
}

export function TaskEditForm({ item, onSave, onCancel }: TaskEditFormProps) {
  const [draft, setDraft] = useState<TaskDraft>(() => toDraft(item))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.task.trim()) return
    onSave(draftChanges(item, draft))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl bg-slate-50 p-4">
      <TaskFields draft={draft} onChange={setDraft} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm">
          Save
        </Button>
      </div>
    </form>
  )
}

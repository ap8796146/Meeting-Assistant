import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EMPTY_TASK_DRAFT } from '@/constants/tasks'
import type { ActionItemCreate } from '@/types/api'
import type { TaskDraft } from '@/types/tasks'
import { draftToCreate } from '@/utils/tasks'
import { TaskFields } from './TaskFields'

interface AddTaskFormProps {
  onAdd: (input: ActionItemCreate) => Promise<boolean>
}

export function AddTaskForm({ onAdd }: AddTaskFormProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<TaskDraft>(EMPTY_TASK_DRAFT)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.task.trim()) return
    setBusy(true)
    const ok = await onAdd(draftToCreate(draft))
    setBusy(false)
    if (ok) {
      setDraft(EMPTY_TASK_DRAFT)
      setOpen(false)
    }
  }

  if (!open) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Add task
      </Button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl bg-slate-50 p-4">
      <TaskFields draft={draft} onChange={setDraft} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={busy}>
          {busy && <Spinner />}
          Add task
        </Button>
      </div>
    </form>
  )
}

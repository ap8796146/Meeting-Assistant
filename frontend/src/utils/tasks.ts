import { PRIORITIES, PRIORITY_ORDER } from '@/constants/priority'
import type { TaskStatusFilter } from '@/constants/tasks'
import type { ActionItem, ActionItemCreate, ActionItemUpdate, Priority } from '@/types/api'
import type { TaskDraft } from '@/types/tasks'

// Pending first → high priority first → earliest deadline first (no deadline last)
export function sortTasks(items: ActionItem[]): ActionItem[] {
  return [...items].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'pending' ? -1 : 1
    if (a.priority !== b.priority) return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    return (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')
  })
}

export function filterTasks(items: ActionItem[], status: TaskStatusFilter, ownerQuery: string): ActionItem[] {
  const query = ownerQuery.trim().toLowerCase()
  return items.filter(
    (item) =>
      (status === 'all' || item.status === status) &&
      (!query || (item.owner ?? '').toLowerCase().includes(query)),
  )
}

export function isPriority(value: string): value is Priority {
  return (PRIORITIES as readonly string[]).includes(value)
}

export function toDraft(item: ActionItem): TaskDraft {
  return {
    task: item.task,
    owner: item.owner ?? '',
    deadline: item.deadline ?? '',
    priority: item.priority,
  }
}

// '' → null, so clearing a field really clears it in the database
function emptyToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export function draftToCreate(draft: TaskDraft): ActionItemCreate {
  return {
    task: draft.task.trim(),
    owner: emptyToNull(draft.owner),
    deadline: emptyToNull(draft.deadline),
    priority: draft.priority,
  }
}

// Only the fields that actually changed (PATCH should send the minimum)
export function draftChanges(item: ActionItem, draft: TaskDraft): ActionItemUpdate {
  const changes: ActionItemUpdate = {}
  const task = draft.task.trim()
  const owner = emptyToNull(draft.owner)
  const deadline = emptyToNull(draft.deadline)

  if (task && task !== item.task) changes.task = task
  if (owner !== item.owner) changes.owner = owner
  if (deadline !== item.deadline) changes.deadline = deadline
  if (draft.priority !== item.priority) changes.priority = draft.priority
  return changes
}

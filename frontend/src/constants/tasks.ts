import type { TaskDraft } from '@/types/tasks'

export const TASK_STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'done', label: 'Done' },
] as const

export type TaskStatusFilter = (typeof TASK_STATUS_FILTERS)[number]['id']

export const EMPTY_TASK_DRAFT: TaskDraft = {
  task: '',
  owner: '',
  deadline: '',
  priority: 'medium',
}

export const REPROCESS_CONFIRM =
  'Re-running the AI replaces this meeting’s tasks and decisions (including your edits). Continue?'

import type { Priority } from '@/types/api'

// Form values while editing/adding a task (inputs always hold strings; '' means empty)
export interface TaskDraft {
  task: string
  owner: string
  deadline: string
  priority: Priority
}

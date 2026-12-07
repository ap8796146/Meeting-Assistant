import { Search } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TASK_STATUS_FILTERS, type TaskStatusFilter } from '@/constants/tasks'

interface TaskFiltersProps {
  status: TaskStatusFilter
  onStatusChange: (status: TaskStatusFilter) => void
  owner: string
  onOwnerChange: (owner: string) => void
}

export function TaskFilters({ status, onStatusChange, owner, onOwnerChange }: TaskFiltersProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <SegmentedControl options={TASK_STATUS_FILTERS} value={status} onChange={onStatusChange} />
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          className="pl-9"
          placeholder="Filter by owner"
          value={owner}
          onChange={(e) => onOwnerChange(e.target.value)}
        />
      </div>
    </div>
  )
}

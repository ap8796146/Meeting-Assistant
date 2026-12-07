import { PRIORITY_LABELS, PRIORITY_STYLES } from '@/constants/priority'
import type { Priority } from '@/types/api'
import { cn } from '@/utils/cn'

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        PRIORITY_STYLES[priority],
      )}
    >
      {PRIORITY_LABELS[priority]}
    </span>
  )
}

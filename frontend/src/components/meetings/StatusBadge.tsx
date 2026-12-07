import { Spinner } from '@/components/ui/Spinner'
import { PROCESSING_STATUSES, STATUS_LABELS, STATUS_STYLES } from '@/constants/status'
import type { MeetingStatus } from '@/types/api'
import { cn } from '@/utils/cn'

export function StatusBadge({ status }: { status: MeetingStatus }) {
  const working = PROCESSING_STATUSES.includes(status)

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
        STATUS_STYLES[status],
      )}
    >
      {working && <Spinner className="h-3 w-3" />}
      {STATUS_LABELS[status]}
    </span>
  )
}

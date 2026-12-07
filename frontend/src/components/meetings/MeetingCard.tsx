import type { KeyboardEvent, MouseEvent } from 'react'
import { CalendarDays, ChevronRight, Clock, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PROCESSING_STATUSES } from '@/constants/status'
import type { Meeting } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { PipelineProgress } from './PipelineProgress'
import { StatusBadge } from './StatusBadge'

interface MeetingCardProps {
  meeting: Meeting
  onOpen: (id: number) => void
  onRetry: (id: number) => void
}

export function MeetingCard({ meeting, onOpen, onRetry }: MeetingCardProps) {
  const failed = meeting.status === 'failed'
  const processing = PROCESSING_STATUSES.includes(meeting.status)

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(meeting.id)
    }
  }

  function handleRetry(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation() // don't also open the card
    onRetry(meeting.id)
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(meeting.id)}
      onKeyDown={handleKeyDown}
      className="group flex cursor-pointer flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md focus:ring-2 focus:ring-indigo-200 focus:outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold text-slate-900 group-hover:text-indigo-700">{meeting.title}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <CalendarDays className="h-4 w-4" />
            {meeting.meeting_date ?? 'No date'}
          </p>
        </div>
        <StatusBadge status={meeting.status} />
      </div>

      {processing && <PipelineProgress status={meeting.status} />}

      {meeting.summary && <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600">{meeting.summary}</p>}

      {failed && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{meeting.error}</p>}

      <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          Uploaded {formatDateTime(meeting.created_at)}
        </span>
        {failed ? (
          <Button size="sm" variant="secondary" onClick={handleRetry}>
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </Button>
        ) : (
          <span className="flex items-center gap-1 font-medium text-indigo-600 opacity-0 transition-opacity group-hover:opacity-100">
            View details
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </article>
  )
}

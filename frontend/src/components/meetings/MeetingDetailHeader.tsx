import { CalendarDays, Clock, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import type { Meeting } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { PipelineProgress } from './PipelineProgress'
import { StatusBadge } from './StatusBadge'

interface MeetingDetailHeaderProps {
  meeting: Meeting
  isProcessing: boolean
  onReprocess: (retranscribe: boolean) => void
}

export function MeetingDetailHeader({ meeting, isProcessing, onReprocess }: MeetingDetailHeaderProps) {
  return (
    <div className="mb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{meeting.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" />
              {meeting.meeting_date ?? 'No date'}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              Uploaded {formatDateTime(meeting.created_at)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={meeting.status} />
          {!isProcessing && (
            <>
              <Button variant="secondary" size="sm" onClick={() => onReprocess(false)}>
                <RefreshCw className="h-4 w-4" />
                Re-run AI
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onReprocess(true)}>
                Re-transcribe
              </Button>
            </>
          )}
        </div>
      </div>

      {isProcessing && <PipelineProgress status={meeting.status} />}

      {meeting.status === 'failed' && (
        <div className="mt-4">
          <ErrorBanner message={meeting.error ?? 'Processing failed.'} />
        </div>
      )}
    </div>
  )
}

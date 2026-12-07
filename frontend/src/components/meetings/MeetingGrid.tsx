import { Mic } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { api } from '@/services/api'
import type { Meeting } from '@/types/api'
import { getErrorMessage } from '@/utils/errors'
import { MeetingCard } from './MeetingCard'

interface MeetingGridProps {
  meetings: Meeting[]
  onOpen: (id: number) => void
  onChanged: () => void
}

export function MeetingGrid({ meetings, onOpen, onChanged }: MeetingGridProps) {
  async function handleRetry(id: number) {
    try {
      await api.reprocessMeeting(id)
      onChanged()
    } catch (error) {
      alert(`Retry failed: ${getErrorMessage(error)}`)
    }
  }

  if (meetings.length === 0) {
    return (
      <EmptyState
        icon={Mic}
        title="No meetings yet"
        description="Upload your first recording above. It will be transcribed and summarised automatically."
      />
    )
  }

  return (
    <section>
      <h2 className="mb-4 text-lg font-semibold text-slate-900">Recent meetings</h2>
      <div className="grid gap-5 lg:grid-cols-2">
        {meetings.map((meeting) => (
          <MeetingCard
            key={meeting.id}
            meeting={meeting}
            onOpen={onOpen}
            onRetry={(id) => void handleRetry(id)}
          />
        ))}
      </div>
    </section>
  )
}

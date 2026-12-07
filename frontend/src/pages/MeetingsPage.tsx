import { useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { MeetingDetailView } from '@/components/meetings/MeetingDetailView'
import { MeetingGrid } from '@/components/meetings/MeetingGrid'
import { MeetingStats } from '@/components/meetings/MeetingStats'
import { UploadCard } from '@/components/meetings/UploadCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { useMeetings } from '@/hooks/useMeetings'

export function MeetingsPage() {
  const { meetings, error, loading, refresh } = useMeetings()
  const [selectedId, setSelectedId] = useState<number | null>(null)

  if (selectedId !== null) {
    return (
      <MeetingDetailView
        meetingId={selectedId}
        onBack={() => {
          setSelectedId(null)
          void refresh()
        }}
      />
    )
  }

  return (
    <>
      <PageHeader
        title="Meetings"
        description="Upload a recording — it's transcribed, summarised and indexed on this machine."
      />

      <MeetingStats meetings={meetings} />
      <UploadCard onUploaded={() => void refresh()} />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <EmptyState title="Loading meetings…" />
      ) : (
        <MeetingGrid meetings={meetings} onOpen={setSelectedId} onChanged={() => void refresh()} />
      )}
    </>
  )
}

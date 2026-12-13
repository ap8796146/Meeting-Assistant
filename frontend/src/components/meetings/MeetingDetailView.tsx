import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { AddTaskForm } from '@/components/tasks/AddTaskForm'
import { ReviewNotice } from '@/components/tasks/ReviewNotice'
import { TaskList } from '@/components/tasks/TaskList'
import { REPROCESS_CONFIRM } from '@/constants/tasks'
import { useMeetingDetail } from '@/hooks/useMeetingDetail'
import { DecisionList } from './DecisionList'
import { MeetingDetailHeader } from './MeetingDetailHeader'
import { SummarySection } from './SummarySection'
import { TranscriptView } from './TranscriptView'

interface MeetingDetailViewProps {
  meetingId: number
  onBack: () => void
}

export function MeetingDetailView({ meetingId, onBack }: MeetingDetailViewProps) {
  const { meeting, decisions, items, loading, isProcessing, error, updateTask, addTask, reprocess, deleting, remove } =
    useMeetingDetail(meetingId)

  async function handleDelete() {
    if (await remove()) onBack()
  }

  function handleReprocess(retranscribe: boolean) {
    if (meeting?.status === 'done' && !window.confirm(REPROCESS_CONFIRM)) return
    void reprocess(retranscribe)
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={onBack} className="mb-4 -ml-3">
        <ArrowLeft className="h-4 w-4" />
        Back to meetings
      </Button>

      {error && <ErrorBanner message={error} />}

      {loading || !meeting ? (
        <EmptyState title="Loading meeting…" />
      ) : (
        <>
          <MeetingDetailHeader
            meeting={meeting}
            isProcessing={isProcessing}
            deleting={deleting}
            onReprocess={handleReprocess}
            onDelete={() => void handleDelete()}
          />

          <div className="grid gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <SummarySection summary={meeting.summary} isProcessing={isProcessing} />
              <DecisionList decisions={decisions} />

              <Card title={`Action items (${items.length})`}>
                {items.length > 0 && <ReviewNotice />}
                <TaskList
                  items={items}
                  emptyText={isProcessing ? 'Tasks will appear when processing finishes.' : 'No action items.'}
                  onUpdate={(item, changes) => void updateTask(item, changes)}
                />
                <div className="mt-4">
                  <AddTaskForm onAdd={addTask} />
                </div>
              </Card>
            </div>

            <div>
              <TranscriptView transcriptJson={meeting.transcript_json} />
            </div>
          </div>
        </>
      )}
    </>
  )
}

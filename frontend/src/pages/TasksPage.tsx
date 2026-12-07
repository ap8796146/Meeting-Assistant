import { useMemo, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ReviewNotice } from '@/components/tasks/ReviewNotice'
import { TaskFilters } from '@/components/tasks/TaskFilters'
import { TaskList } from '@/components/tasks/TaskList'
import { TaskStats } from '@/components/tasks/TaskStats'
import { Card } from '@/components/ui/Card'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import type { TaskStatusFilter } from '@/constants/tasks'
import { useActionItems } from '@/hooks/useActionItems'
import { useMeetings } from '@/hooks/useMeetings'
import { filterTasks } from '@/utils/tasks'

export function TasksPage() {
  const { items, loading, error, updateTask } = useActionItems()
  const { meetings } = useMeetings()
  const [status, setStatus] = useState<TaskStatusFilter>('pending')
  const [owner, setOwner] = useState('')

  // meeting id → title, so each task can show where it came from
  const meetingTitles = useMemo(
    () => Object.fromEntries(meetings.map((m) => [m.id, m.title])) as Record<number, string>,
    [meetings],
  )

  const visible = filterTasks(items, status, owner)

  return (
    <>
      <PageHeader title="Tasks" description="Action items from all your meetings." />
      <TaskStats items={items} />

      {error && <ErrorBanner message={error} />}

      <Card>
        <ReviewNotice />
        <TaskFilters status={status} onStatusChange={setStatus} owner={owner} onOwnerChange={setOwner} />
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading tasks…</p>
        ) : (
          <TaskList
            items={visible}
            meetingTitles={meetingTitles}
            emptyText="No tasks match these filters."
            onUpdate={(item, changes) => void updateTask(item, changes)}
          />
        )}
      </Card>
    </>
  )
}

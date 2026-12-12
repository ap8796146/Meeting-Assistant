import { useState } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import type { TabId } from '@/constants/navigation'
import { AskPage } from '@/pages/AskPage'
import { MeetingsPage } from '@/pages/MeetingsPage'
import { ModelPage } from '@/pages/ModelPage'
import { TasksPage } from '@/pages/TasksPage'

export default function App() {
  const [tab, setTab] = useState<TabId>('meetings')

  return (
    <AppShell active={tab} onChange={setTab}>
      {tab === 'meetings' && <MeetingsPage />}
      {tab === 'tasks' && <TasksPage />}
      {tab === 'ask' && <AskPage />}
      {tab === 'model' && <ModelPage />}
    </AppShell>
  )
}

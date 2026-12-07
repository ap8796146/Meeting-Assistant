import { Label } from '@/components/ui/Label'
import { Select } from '@/components/ui/Select'
import { ALL_MEETINGS } from '@/constants/ask'
import type { Meeting } from '@/types/api'

interface MeetingScopeSelectProps {
  meetings: Meeting[]
  value: number | null
  onChange: (meetingId: number | null) => void
}

export function MeetingScopeSelect({ meetings, value, onChange }: MeetingScopeSelectProps) {
  const ready = meetings.filter((m) => m.status === 'done') // only indexed meetings can be searched

  return (
    <div className="w-full sm:w-72">
      <Label htmlFor="ask-scope">Search in</Label>
      <Select
        id="ask-scope"
        value={value === null ? ALL_MEETINGS : String(value)}
        onChange={(e) => onChange(e.target.value === ALL_MEETINGS ? null : Number(e.target.value))}
      >
        <option value={ALL_MEETINGS}>All meetings ({ready.length})</option>
        {ready.map((meeting) => (
          <option key={meeting.id} value={meeting.id}>
            {meeting.title}
          </option>
        ))}
      </Select>
    </div>
  )
}

import { FileText, Mic } from 'lucide-react'

interface DocContextBadgeProps {
  fileName: string
  meetingTitle: string | null
}

export function DocContextBadge({ fileName, meetingTitle }: DocContextBadgeProps) {
  return (
    <div className="mb-3 flex flex-wrap gap-2 text-xs font-medium">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 text-sky-700">
        <FileText className="h-3.5 w-3.5" />
        {fileName}
      </span>
      {meetingTitle && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-violet-700">
          <Mic className="h-3.5 w-3.5" />
          {meetingTitle}
        </span>
      )}
    </div>
  )
}

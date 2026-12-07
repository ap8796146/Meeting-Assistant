import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { formatTime } from '@/utils/format'
import { parseTranscript } from '@/utils/transcript'

export function TranscriptView({ transcriptJson }: { transcriptJson: string | null }) {
  const segments = useMemo(() => parseTranscript(transcriptJson), [transcriptJson])
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const visible = q ? segments.filter((s) => s.text.toLowerCase().includes(q)) : segments

  return (
    <Card title="Transcript" description={`${segments.length} segments`} className="lg:sticky lg:top-8">
      {segments.length === 0 ? (
        <p className="text-sm text-slate-500">No transcript yet.</p>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search the transcript" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          <ol className="mt-4 max-h-[32rem] space-y-3 overflow-y-auto pr-2">
            {visible.map((segment, index) => (
              <li key={`${segment.start}-${index}`} className="flex gap-3 text-sm">
                <span className="shrink-0 pt-0.5 font-mono text-xs text-indigo-600">{formatTime(segment.start)}</span>
                <span className="text-slate-700">{segment.text}</span>
              </li>
            ))}
            {visible.length === 0 && <li className="text-sm text-slate-500">No lines match “{query}”.</li>}
          </ol>
        </>
      )}
    </Card>
  )
}

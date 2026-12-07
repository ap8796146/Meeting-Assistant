import { Card } from '@/components/ui/Card'

interface SummarySectionProps {
  summary: string | null
  isProcessing: boolean
}

export function SummarySection({ summary, isProcessing }: SummarySectionProps) {
  return (
    <Card title="Summary">
      {summary ? (
        <p className="text-base leading-7 text-slate-700">{summary}</p>
      ) : (
        <p className="text-sm text-slate-500">
          {isProcessing ? 'The summary will appear when processing finishes.' : 'No summary available.'}
        </p>
      )}
    </Card>
  )
}

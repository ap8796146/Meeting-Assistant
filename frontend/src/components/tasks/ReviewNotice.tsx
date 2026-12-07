import { Info } from 'lucide-react'

export function ReviewNotice() {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>AI-generated — please review owners and deadlines. Use the pencil to fix anything.</span>
    </div>
  )
}

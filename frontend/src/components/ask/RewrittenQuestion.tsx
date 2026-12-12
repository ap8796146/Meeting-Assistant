import { CornerDownRight } from 'lucide-react'

// Shows how a follow-up was understood: "why?" → "Why were there connectivity problems…?"
export function RewrittenQuestion({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <p className="mb-2 flex items-start gap-1.5 text-xs text-slate-500">
      <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        Understood as: <span className="italic">“{text}”</span>
      </span>
    </p>
  )
}

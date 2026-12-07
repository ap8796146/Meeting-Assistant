import { Sparkles } from 'lucide-react'
import { SUGGESTED_QUESTIONS } from '@/constants/ask'

export function SuggestedQuestions({ onPick }: { onPick: (question: string) => void }) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
        <Sparkles className="h-6 w-6" />
      </div>
      <p className="text-base font-medium text-slate-900">Ask anything about your meetings</p>
      <p className="mt-1 text-sm text-slate-500">Answers come only from your recordings, with sources and timestamps.</p>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {SUGGESTED_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => onPick(question)}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  )
}

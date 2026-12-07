import { Fragment } from 'react'
import { splitCitations } from '@/utils/citations'

interface AnswerTextProps {
  text: string
  onCite: (sourceNumber: number) => void
}

// Renders the answer; every "[n]" becomes a small clickable badge
export function AnswerText({ text, onCite }: AnswerTextProps) {
  return (
    <p className="text-base leading-7 whitespace-pre-wrap text-slate-800">
      {splitCitations(text).map((part, index) =>
        part.kind === 'text' ? (
          <Fragment key={index}>{part.value}</Fragment>
        ) : (
          <button
            key={index}
            type="button"
            onClick={() => onCite(part.number)}
            title={`Show source ${part.number}`}
            className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-indigo-100 px-1 align-text-top text-xs font-semibold text-indigo-700 hover:bg-indigo-200"
          >
            {part.number}
          </button>
        ),
      )}
    </p>
  )
}

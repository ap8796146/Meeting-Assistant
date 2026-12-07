export type AnswerPart = { kind: 'text'; value: string } | { kind: 'cite'; number: number }

// "George will fix it [1] by Friday [2]." →
// [text "George will fix it ", cite 1, text " by Friday ", cite 2, text "."]
export function splitCitations(text: string): AnswerPart[] {
  return text
    .split(/(\[\d+\])/g)
    .filter((part) => part !== '')
    .map((part): AnswerPart => {
      const match = /^\[(\d+)\]$/.exec(part)
      return match ? { kind: 'cite', number: Number(match[1]) } : { kind: 'text', value: part }
    })
}

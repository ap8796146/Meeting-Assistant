export type DocKind = 'pdf' | 'docx' | 'xlsx' | 'csv' | 'txt' | 'md'
export type DocAction = 'auto' | 'answer' | 'edit'
export type DocChangeOp = 'replace' | 'insert_after' | 'delete'

export interface ChatDocument {
  doc_id: string
  filename: string
  kind: DocKind
  output_format: string
  block_count: number
  chars: number
}

export interface DocChange {
  id: string
  op: DocChangeOp
  block: string
  old_text: string
  new_text: string
  reason: string
}

interface DocResponseBase {
  doc_id: string
  question: string
  rewritten_question: string | null
  document: string
  meeting_title: string | null
  seconds: number
}

export interface DocAnswerResponse extends DocResponseBase {
  type: 'answer'
  found: boolean
  answer: string
}

export interface DocEditsResponse extends DocResponseBase {
  type: 'edits'
  summary: string
  changes: DocChange[]
  sections: number
}

export type DocAskResponse = DocAnswerResponse | DocEditsResponse

export interface ApplyResponse {
  filename: string
  download_url: string
  applied: number
}

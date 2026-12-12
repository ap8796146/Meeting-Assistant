// ---------- Meetings ----------
export type MeetingStatus =
  | 'uploaded'
  | 'queued'
  | 'transcribing'
  | 'extracting'
  | 'indexing'
  | 'done'
  | 'failed'

export interface Meeting {
  id: number
  title: string
  meeting_date: string | null
  audio_file: string
  status: MeetingStatus
  transcript_json: string | null
  summary: string | null
  error: string | null
  created_at: string
}

export interface TranscriptSegment {
  start: number
  end: number
  text: string
}

// ---------- Action items & decisions ----------
export type Priority = 'high' | 'medium' | 'low'
export type TaskStatus = 'pending' | 'done'

export interface ActionItem {
  id: number
  meeting_id: number
  task: string
  owner: string | null
  deadline: string | null
  priority: Priority
  status: TaskStatus
}

export type ActionItemCreate = Pick<ActionItem, 'task'> &
  Partial<Pick<ActionItem, 'owner' | 'deadline' | 'priority'>>

export type ActionItemUpdate = Partial<Pick<ActionItem, 'task' | 'owner' | 'deadline' | 'priority' | 'status'>>

export type ActionItemFilters = {
  status?: TaskStatus
  owner?: string
}

export interface Decision {
  id: number
  meeting_id: number
  text: string
}

export interface MeetingDetail {
  meeting: Meeting
  action_items: ActionItem[]
  decisions: Decision[]
}

// ---------- Health ----------
export interface Health {
  status: string
  llm_model: string
  embed_model: string
  indexed_chunks: number
}

// ---------- Ask (RAG) ----------
export interface AskSource {
  number: number
  meeting_id: number
  title: string
  meeting_date: string
  time: string
  start: number
  score: number
  cited: boolean
  text: string
}

export type AskMode = 'search' | 'whole_meeting'          // what the backend used
export type AskModeOption = 'auto' | 'search' | 'whole'   // what the user can choose

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface AskResponse {
  question: string
  rewritten_question: string | null
  found: boolean
  answer: string
  mode: AskMode
  scope_title: string | null
  sources: AskSource[]
  seconds: number
}
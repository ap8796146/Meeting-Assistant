import { ASK_TOP_K } from '@/constants/config'
import type {
  ActionItem,
  ActionItemCreate,
  ActionItemFilters,
  ActionItemUpdate,
  AskModeOption,
  ChatTurn,
  AskResponse,
  Health,
  Meeting,
  MeetingDetail,
} from '@/types/api'
import type { ApplyResponse, ChatDocument, DocAction, DocAskResponse } from '@/types/documents'
import type { Benchmark, ModelInfo, ModelStats } from '@/types/model'
import { toQueryString } from '@/utils/query'
import { jsonBody, request } from './http'

export const api = {
  // ---------- Health ----------
  health: () => request<Health>('/health'),

  // ---------- Meetings ----------
  listMeetings: () => request<Meeting[]>('/meetings'),

  getMeeting: (id: number) => request<MeetingDetail>(`/meetings/${id}`),

  uploadMeeting: (form: FormData) =>
    request<Meeting>('/meetings', { method: 'POST', body: form }),

  reprocessMeeting: (id: number, retranscribe = false) =>
    request<{ message: string; meeting_id: number }>(
      `/meetings/${id}/reprocess${retranscribe ? '?retranscribe=true' : ''}`,
      { method: 'POST' },
    ),

  deleteMeeting: (id: number) =>
    request<{ deleted: boolean; meeting_id: number }>(`/meetings/${id}`, { method: 'DELETE' }),

  // ---------- Action items ----------
  listActionItems: (filters: ActionItemFilters = {}) =>
    request<ActionItem[]>(`/action-items${toQueryString(filters)}`),

  addActionItem: (meetingId: number, item: ActionItemCreate) =>
    request<ActionItem>(`/meetings/${meetingId}/action-items`, { method: 'POST', ...jsonBody(item) }),

  updateActionItem: (id: number, changes: ActionItemUpdate) =>
    request<ActionItem>(`/action-items/${id}`, { method: 'PATCH', ...jsonBody(changes) }),

  // ---------- Ask ----------
  ask: (
    question: string,
    meetingId: number | null = null,
    mode: AskModeOption = 'auto',
    history: ChatTurn[] = [],
  ) =>
    request<AskResponse>('/ask', {
      method: 'POST',
      ...jsonBody({ question, meeting_id: meetingId, k: ASK_TOP_K, mode, history }),
    }),

  // ---------- Model dashboard ----------
  modelInfo: () => request<ModelInfo>('/model'),

  modelStats: () => request<ModelStats>('/model/stats'),

  runBenchmark: () => request<Benchmark>('/model/benchmark', { method: 'POST' }),

  // ---------- Documents attached in the chat ----------
  uploadDocument: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<ChatDocument>('/documents', { method: 'POST', body: form })
  },

  askDocument: (
    docId: string,
    body: { question: string; meeting_id: number | null; action: DocAction; history: ChatTurn[] },
  ) => request<DocAskResponse>(`/documents/${docId}/ask`, { method: 'POST', ...jsonBody(body) }),

  applyDocumentChanges: (docId: string, changeIds: string[]) =>
    request<ApplyResponse>(`/documents/${docId}/apply`, { method: 'POST', ...jsonBody({ change_ids: changeIds }) }),

  deleteDocument: (docId: string) => request<{ deleted: boolean }>(`/documents/${docId}`, { method: 'DELETE' }),
}

import { ASK_TOP_K } from '@/constants/config'
import type {
  ActionItem,
  ActionItemCreate,
  ActionItemFilters,
  ActionItemUpdate,
  AskModeOption,
  AskResponse,
  Health,
  Meeting,
  MeetingDetail,
} from '@/types/api'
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

  // ---------- Action items ----------
  listActionItems: (filters: ActionItemFilters = {}) =>
    request<ActionItem[]>(`/action-items${toQueryString(filters)}`),

  addActionItem: (meetingId: number, item: ActionItemCreate) =>
    request<ActionItem>(`/meetings/${meetingId}/action-items`, { method: 'POST', ...jsonBody(item) }),

  updateActionItem: (id: number, changes: ActionItemUpdate) =>
    request<ActionItem>(`/action-items/${id}`, { method: 'PATCH', ...jsonBody(changes) }),

  // ---------- Ask ----------
  ask: (question: string, meetingId: number | null = null, mode: AskModeOption = 'auto') =>
    request<AskResponse>('/ask', {
      method: 'POST',
      ...jsonBody({ question, meeting_id: meetingId, k: ASK_TOP_K, mode }),
    }),
}
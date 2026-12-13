import { useCallback, useEffect, useState } from 'react'
import { MEETINGS_POLL_MS } from '@/constants/config'
import { PROCESSING_STATUSES } from '@/constants/status'
import { api } from '@/services/api'
import type { ActionItem, ActionItemCreate, Decision, Meeting } from '@/types/api'
import { getErrorMessage } from '@/utils/errors'
import { usePolling } from './usePolling'
import { useTaskMutations } from './useTaskMutations'

export function useMeetingDetail(meetingId: number) {
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [items, setItems] = useState<ActionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const detail = await api.getMeeting(meetingId)
      setMeeting(detail.meeting)
      setDecisions(detail.decisions)
      setItems(detail.action_items)
      setError(null)
    } catch (e) {
      setError(`Could not load the meeting: ${getErrorMessage(e)}`)
    } finally {
      setLoading(false)
    }
  }, [meetingId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Poll while the AI is still working on this meeting
  const isProcessing = meeting !== null && PROCESSING_STATUSES.includes(meeting.status)
  usePolling(() => void refresh(), MEETINGS_POLL_MS, isProcessing)

  const { updateTask, addTask, error: mutationError } = useTaskMutations(setItems)

  const addTaskToMeeting = useCallback(
    (input: ActionItemCreate) => addTask(meetingId, input),
    [addTask, meetingId],
  )

  const reprocess = useCallback(
    async (retranscribe: boolean) => {
      try {
        await api.reprocessMeeting(meetingId, retranscribe)
        await refresh()
      } catch (e) {
        setError(`Could not restart processing: ${getErrorMessage(e)}`)
      }
    },
    [meetingId, refresh],
  )

  const [deleting, setDeleting] = useState(false)

  // Returns true when the meeting is gone (the caller then leaves the detail view)
  const remove = useCallback(async () => {
    setDeleting(true)
    try {
      await api.deleteMeeting(meetingId)
      return true
    } catch (e) {
      setError(`Could not delete the meeting: ${getErrorMessage(e)}`)
      return false
    } finally {
      setDeleting(false)
    }
  }, [meetingId])

  return {
    meeting,
    decisions,
    items,
    loading,
    isProcessing,
    error: error ?? mutationError,
    updateTask,
    addTask: addTaskToMeeting,
    reprocess,
    deleting,
    remove,
  }
}

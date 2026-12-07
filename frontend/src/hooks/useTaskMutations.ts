import { useCallback, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { api } from '@/services/api'
import type { ActionItem, ActionItemCreate, ActionItemUpdate } from '@/types/api'
import { getErrorMessage } from '@/utils/errors'

type SetItems = Dispatch<SetStateAction<ActionItem[]>>

// Shared "update / add task" logic for any list of tasks (meeting detail AND tasks page)
export function useTaskMutations(setItems: SetItems) {
  const [error, setError] = useState<string | null>(null)

  const updateTask = useCallback(
    async (original: ActionItem, changes: ActionItemUpdate) => {
      // 1. Optimistic: show the change immediately
      setItems((items) => items.map((i) => (i.id === original.id ? { ...i, ...changes } : i)))
      try {
        // 2. Save; use the server's version as the truth
        const saved = await api.updateActionItem(original.id, changes)
        setItems((items) => items.map((i) => (i.id === saved.id ? saved : i)))
        setError(null)
      } catch (e) {
        // 3. Failed: roll back to the original
        setItems((items) => items.map((i) => (i.id === original.id ? original : i)))
        setError(`Could not save the task: ${getErrorMessage(e)}`)
      }
    },
    [setItems],
  )

  const addTask = useCallback(
    async (meetingId: number, input: ActionItemCreate): Promise<boolean> => {
      try {
        const created = await api.addActionItem(meetingId, input)
        setItems((items) => [...items, created])
        setError(null)
        return true
      } catch (e) {
        setError(`Could not add the task: ${getErrorMessage(e)}`)
        return false
      }
    },
    [setItems],
  )

  return { updateTask, addTask, error }
}

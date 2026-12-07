import { useCallback, useEffect, useState } from 'react'
import { api } from '@/services/api'
import type { ActionItem } from '@/types/api'
import { getErrorMessage } from '@/utils/errors'
import { useTaskMutations } from './useTaskMutations'

// All action items across all meetings (filtering happens in the page, instantly)
export function useActionItems() {
  const [items, setItems] = useState<ActionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setItems(await api.listActionItems())
      setLoadError(null)
    } catch (e) {
      setLoadError(`Could not load tasks: ${getErrorMessage(e)}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const { updateTask, error: mutationError } = useTaskMutations(setItems)

  return { items, loading, error: loadError ?? mutationError, refresh, updateTask }
}

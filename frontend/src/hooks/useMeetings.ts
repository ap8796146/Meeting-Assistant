import { useCallback, useEffect, useState } from 'react'
import { MEETINGS_POLL_MS } from '@/constants/config'
import { PROCESSING_STATUSES } from '@/constants/status'
import { api } from '@/services/api'
import type { Meeting } from '@/types/api'
import { getErrorMessage } from '@/utils/errors'
import { usePolling } from './usePolling'

export function useMeetings() {
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      setMeetings(await api.listMeetings())
      setError(null)
    } catch (e) {
      setError(`Could not load meetings: ${getErrorMessage(e)}`)
    } finally {
      setLoading(false)
    }
  }, [])

  // Load once when the page opens
  useEffect(() => {
    void refresh()
  }, [refresh])

  // Keep refreshing only while something is being processed
  const isProcessing = meetings.some((m) => PROCESSING_STATUSES.includes(m.status))
  usePolling(() => void refresh(), MEETINGS_POLL_MS, isProcessing)

  return { meetings, error, loading, isProcessing, refresh }
}
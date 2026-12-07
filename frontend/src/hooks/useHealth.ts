import { useCallback, useEffect, useState } from 'react'
import { HEALTH_POLL_MS } from '@/constants/config'
import { api } from '@/services/api'
import type { Health } from '@/types/api'
import { usePolling } from './usePolling'

// Returns the health info, or null when the backend is unreachable
export function useHealth(): Health | null {
  const [health, setHealth] = useState<Health | null>(null)

  const check = useCallback(async () => {
    try {
      setHealth(await api.health())
    } catch {
      setHealth(null)
    }
  }, [])

  useEffect(() => {
    void check()
  }, [check])

  usePolling(() => void check(), HEALTH_POLL_MS)

  return health
}
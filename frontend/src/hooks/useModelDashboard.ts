import { useCallback, useEffect, useState } from 'react'
import { MODEL_STATS_POLL_MS } from '@/constants/model'
import { api } from '@/services/api'
import type { Benchmark, ModelInfo, ModelStats } from '@/types/model'
import { getErrorMessage } from '@/utils/errors'
import { usePolling } from './usePolling'

// Model configuration (loaded once + on Refresh) and call stats (refreshed every few seconds)
export function useModelDashboard() {
  const [info, setInfo] = useState<ModelInfo | null>(null)
  const [stats, setStats] = useState<ModelStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [benchmarking, setBenchmarking] = useState(false)
  const [benchmark, setBenchmark] = useState<Benchmark | null>(null)

  const loadStats = useCallback(async () => {
    try {
      setStats(await api.modelStats())
    } catch {
      // keep the last stats; the error banner comes from refresh()
    }
  }, [])

  const refresh = useCallback(async () => {
    setError(null)
    try {
      const [newInfo, newStats] = await Promise.all([api.modelInfo(), api.modelStats()])
      setInfo(newInfo)
      setStats(newStats)
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }, [])

  const runBenchmark = useCallback(async () => {
    setBenchmarking(true)
    setError(null)
    try {
      setBenchmark(await api.runBenchmark())
      await refresh() // the model is now loaded → show it under "Loaded in memory"
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBenchmarking(false)
    }
  }, [refresh])

  useEffect(() => {
    void refresh()
  }, [refresh])

  usePolling(() => void loadStats(), MODEL_STATS_POLL_MS)

  return {
    info,
    stats,
    error,
    benchmarking,
    benchmark: benchmark ?? stats?.last_benchmark ?? null,
    refresh,
    runBenchmark,
  }
}

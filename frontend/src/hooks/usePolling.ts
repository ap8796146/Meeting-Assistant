import { useEffect, useRef } from 'react'

// Call `callback` every `intervalMs` milliseconds while `enabled` is true
export function usePolling(callback: () => void, intervalMs: number, enabled = true): void {
  const savedCallback = useRef(callback)

  // Always remember the latest callback (without restarting the timer)
  useEffect(() => {
    savedCallback.current = callback
  }, [callback])

  useEffect(() => {
    if (!enabled) return
    const timer = setInterval(() => savedCallback.current(), intervalMs)
    return () => clearInterval(timer) // cleanup: stop the timer
  }, [intervalMs, enabled])
}

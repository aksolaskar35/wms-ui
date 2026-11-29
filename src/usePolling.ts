import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'

export const POLL_MS = 3000

/**
 * Fetches `path` now and then every few seconds while the tab is visible.
 * Only the newest request may update the screen, so a slow old response
 * can never overwrite newer data.
 */
export function usePolling<T>(path: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const requestId = ++latest.current
    try {
      const result = await api<T>(path)
      if (requestId !== latest.current) return
      setData(result)
      setError('')
      setUpdatedAt(new Date())
    } catch (e) {
      if (requestId === latest.current) setError((e as Error).message)
    }
  }, [path])

  useEffect(() => {
    let timer: number | undefined
    let stopped = false
    let running = false

    // The next poll is scheduled only after this one ends, so requests do not pile up.
    const tick = async () => {
      if (running) return
      running = true
      window.clearTimeout(timer)
      if (!document.hidden) await refresh()
      running = false
      if (!stopped) timer = window.setTimeout(tick, POLL_MS)
    }
    const onVisible = () => {
      if (!document.hidden) void tick()
    }

    void tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      latest.current++
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  return { data, error, updatedAt, refresh }
}

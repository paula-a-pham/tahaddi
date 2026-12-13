import { useEffect, useState } from 'react'

/** The current time, updated every `ms` while `active` (for timers on screen). */
export function useNow(ms = 200, active = true) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms, active])
  return now
}

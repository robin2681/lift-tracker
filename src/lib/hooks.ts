import { useEffect, useMemo, useState } from 'react'
import { useApp, exerciseInfo } from './store'
import { analyse } from './stats'
import type { Workout } from './types'

let cache: { key: Workout[]; ex: unknown; value: ReturnType<typeof analyse> } | null = null

/** Records and PR flags for all finished workouts (memoised across components). */
export function useAnalysis() {
  const { workouts, exercises } = useApp()
  return useMemo(() => {
    if (cache && cache.key === workouts && cache.ex === exercises) return cache.value
    const value = analyse(workouts, (id) => exerciseInfo(id).type)
    cache = { key: workouts, ex: exercises, value }
    return value
  }, [workouts, exercises])
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

import { useSyncExternalStore } from 'react'
import { closeAllSheets } from './sheets'
import { unlockAudio } from './timer'

/** The guided mobility routine that is playing, if any. */
let current: string | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((s) => s())

export function playRoutine(routineId: string) {
  unlockAudio()
  closeAllSheets()
  current = routineId
  emit()
}
export function stopRoutine() {
  current = null
  emit()
}
export function usePlayer() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l)
      return () => subs.delete(l)
    },
    () => current,
  )
}

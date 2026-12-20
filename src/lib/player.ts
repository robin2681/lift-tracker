import { useSyncExternalStore } from 'react'
import { closeAllSheets } from './sheets'
import { unlockAudio } from './timer'

/** The full-screen guided session that is open, if any. */
export type Playing =
  | { kind: 'mobility'; id: string }
  | { kind: 'timer'; activity: string; minutes: number }
  | { kind: 'breath'; pattern: string; minutes: number }

let current: Playing | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((s) => s())

export function play(p: Playing) {
  unlockAudio()
  closeAllSheets()
  current = p
  emit()
}
export const playRoutine = (id: string) => play({ kind: 'mobility', id })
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

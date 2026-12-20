import { useSyncExternalStore } from 'react'
import type { Incoming } from './routinelink'
import type { Routine } from './types'

export type ShareTarget =
  | { type: 'workout'; id: string }
  | { type: 'exercise'; id: string }
  | { type: 'week' }
  | { type: 'routine'; routine: Routine }
  | { type: 'mobility'; routineId: string; mins: number; moves: number }

/** Detail sheets that can be opened from anywhere in the app. */
export type Sheet =
  | { kind: 'exercise'; id: string }
  | { kind: 'workout'; id: string }
  | { kind: 'routine'; routine: Routine }
  | { kind: 'plates'; kg?: number }
  | { kind: 'onerm' }
  | { kind: 'form'; id: string }
  | { kind: 'move'; id: string }
  | { kind: 'mroutine'; id: string }
  | { kind: 'mcheck' }
  | { kind: 'checkin' }
  | { kind: 'share'; target: ShareTarget }
  | { kind: 'incoming'; inc: Incoming }
  | { kind: 'activity'; id: string }
  | null

let stack: Sheet[] = []
const subs = new Set<() => void>()
const emit = () => subs.forEach((s) => s())

export const openSheet = (s: Sheet) => {
  stack = [...stack, s]
  emit()
}
export const closeSheet = () => {
  stack = stack.slice(0, -1)
  emit()
}
export const closeAllSheets = () => {
  stack = []
  emit()
}
export function useSheets() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l)
      return () => subs.delete(l)
    },
    () => stack,
  )
}

import { useSyncExternalStore } from 'react'

export interface Toast { id: number; title: string; body?: string; tone?: 'pr' | 'info' }
let toasts: Toast[] = []
let n = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach((s) => s())

export function toast(t: Omit<Toast, 'id'>, ms = 3200) {
  const id = ++n
  toasts = [...toasts, { ...t, id }].slice(-3)
  emit()
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== id)
    emit()
  }, ms)
}
export function useToasts() {
  return useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l) }, () => toasts)
}

/** Which past workout is open for editing (kept across reloads of the tab). */
let editId: string | null = (() => { try { return sessionStorage.getItem('lifts.edit') } catch { return null } })()
const esubs = new Set<() => void>()
export function setEditing(id: string | null) {
  editId = id
  try { if (id) sessionStorage.setItem('lifts.edit', id); else sessionStorage.removeItem('lifts.edit') } catch { /* ignore */ }
  esubs.forEach((s) => s())
}
export function useEditing() {
  return useSyncExternalStore((l) => { esubs.add(l); return () => esubs.delete(l) }, () => editId)
}

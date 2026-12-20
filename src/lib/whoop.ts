import { useSyncExternalStore } from 'react'
import { getDoc, put } from './store'
import { toast } from './toast'
import type { RecoveryDay } from './types'
import { isoOf } from './units'

/**
 * WHOOP sync, for the website version of the app with its WHOOP functions set up.
 * The encrypted connection key lives in this browser; only the site's server can open it.
 */

const FN = '/.netlify/functions'
const KEY = 'lifts.whoop'
const LAST = 'lifts.whoop.last'

export type WhoopState =
  | { status: 'checking' }
  | { status: 'unavailable' } // no WHOOP functions on this site
  | { status: 'off' } // available but not connected
  | { status: 'connected'; last: number; syncing: boolean; error?: string }

let state: WhoopState = { status: 'checking' }
const subs = new Set<() => void>()
const set = (s: WhoopState) => {
  state = s
  subs.forEach((f) => f())
}
export const useWhoop = () =>
  useSyncExternalStore(
    (l) => {
      subs.add(l)
      return () => subs.delete(l)
    },
    () => state,
  )

const read = (k: string) => {
  try {
    return localStorage.getItem(k) ?? ''
  } catch {
    return ''
  }
}
const write = (k: string, v: string) => {
  try {
    if (v) localStorage.setItem(k, v)
    else localStorage.removeItem(k)
  } catch { /* storage blocked */ }
}

export const connectionKey = () => read(KEY)
const connected = (extra: Partial<Extract<WhoopState, { status: 'connected' }>> = {}): WhoopState => ({ status: 'connected', last: Number(read(LAST)) || 0, syncing: false, ...extra })

/** Checks whether this site can talk to WHOOP, picks up a fresh connection, and syncs if due. */
export async function initWhoop() {
  const m = location.hash.match(/^#whoop=([\w-]+)/)
  const err = location.hash.match(/^#whoop-error=([\w%-]+)/)
  if (m || err) {
    history.replaceState(null, '', '#recovery')
    dispatchEvent(new HashChangeEvent('hashchange'))
  }
  if (m) {
    write(KEY, m[1])
    write(LAST, '')
  }
  if (err) toast({ title: 'WHOOP didn’t connect', body: decodeURIComponent(err[1]) === 'access_denied' ? 'Access was not allowed.' : 'Please try again.' })

  let available = false
  if (window.top === window.self) {
    try {
      const r = await fetch(`${FN}/whoop-config`, { cache: 'no-store' })
      available = r.ok && (r.headers.get('content-type') ?? '').includes('json') && (await r.json()).configured === true
    } catch { /* offline or no functions */ }
  }
  if (!available) return set(connectionKey() ? connected({ error: 'offline' }) : { status: 'unavailable' })
  if (!connectionKey()) return set({ status: 'off' })
  set(connected())
  if (m) toast({ title: 'WHOOP connected', body: 'Pulling in your recovery and sleep…' })
  if (m || Date.now() - (Number(read(LAST)) || 0) > 30 * 60_000) await syncWhoop(m ? 30 : 7)
}

export function connectWhoop() {
  location.href = `${FN}/whoop-login`
}

let inFlight: Promise<void> | null = null
export function syncWhoop(days = 7): Promise<void> {
  inFlight ??= run(days).finally(() => (inFlight = null))
  return inFlight
}

interface Payload {
  key?: string
  error?: string
  recoveries?: { at: string; score: number; hrv: number; rhr: number }[]
  sleeps?: { end: string; hours: number; performance: number | null }[]
  cycles?: { start: string; strain: number }[]
}

async function run(days: number) {
  const key = connectionKey()
  if (!key) return
  set(connected({ syncing: true }))
  try {
    const res = await fetch(`${FN}/whoop-data`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, days }) })
    const j = (await res.json().catch(() => ({}))) as Payload
    if (j.key) write(KEY, j.key)
    if (res.status === 401) {
      write(KEY, '')
      set({ status: 'off' })
      toast({ title: 'Reconnect WHOOP', body: 'WHOOP asked you to sign in again. Settings → WHOOP → Connect.' })
      return
    }
    if (!res.ok) return set(connected({ error: 'WHOOP didn’t answer. Try again in a bit.' }))
    applyWhoop(j)
    write(LAST, String(Date.now()))
    set(connected())
  } catch {
    set(connected({ error: 'No connection. It will sync next time.' }))
  }
}

/** Writes WHOOP numbers onto each day, keeping anything the person entered themselves. */
export function applyWhoop(j: Payload) {
  const days = new Map<string, Partial<RecoveryDay>>()
  const day = (iso: string) => days.get(iso) ?? (days.set(iso, {}), days.get(iso)!)
  for (const r of j.recoveries ?? []) Object.assign(day(isoOf(Date.parse(r.at))), { whoop: r.score, hrv: r.hrv, rhr: r.rhr })
  for (const s of j.sleeps ?? []) Object.assign(day(isoOf(Date.parse(s.end))), { sleepHours: s.hours, sleepPerf: s.performance })
  for (const c of j.cycles ?? []) Object.assign(day(isoOf(Date.parse(c.start))), { strain: c.strain })
  for (const [date, v] of days) {
    const id = `rec-${date}`
    const cur = getDoc<RecoveryDay>(id)
    const base: RecoveryDay = cur && !cur.deleted
      ? cur
      : { kind: 'recovery', id, updatedAt: 0, date, sleepHours: null, sleepQuality: null, energy: null, soreness: null, stress: null, activities: [] }
    const next = { ...base, ...v, whoopSynced: true }
    const changed = (Object.keys(v) as (keyof RecoveryDay)[]).some((k) => base[k] !== next[k]) || !base.whoopSynced
    if (changed) put<RecoveryDay>(next)
  }
}

export async function disconnectWhoop() {
  const key = connectionKey()
  write(KEY, '')
  write(LAST, '')
  set({ status: 'off' })
  if (key) await fetch(`${FN}/whoop-disconnect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key }) }).catch(() => {})
}

/** For using the same WHOOP connection on another phone or computer. */
export function connectWithKey(key: string) {
  const k = key.trim()
  if (!/^[\w-]{40,}$/.test(k)) return false
  write(KEY, k)
  write(LAST, '')
  set(connected())
  syncWhoop(30)
  return true
}

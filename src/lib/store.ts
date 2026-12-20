/**
 * Local-first store.
 *
 * Every piece of data is a small JSON document (one per workout, routine, custom exercise,
 * month of body weight, plus one settings doc). Documents live in memory, are saved to
 * IndexedDB on this device, and — when the app runs as a Claude artifact — are also synced
 * to the person's private cloud space so the same log shows up on every device.
 * Conflicts resolve per document: the newest `updatedAt` wins.
 */
import Dexie from 'dexie'
import { useSyncExternalStore } from 'react'
import { LIBRARY_BY_ID, matchLibrary } from './exercises'
import {
  DEFAULT_SETTINGS, type BodyEntry, type CustomExercise, type Doc, type ExerciseInfo, type Routine, type MobilitySession, type RecoveryDay, type Settings, type Workout,
} from './types'
import { LB, uid } from './units'

/* ---------- state ---------- */

export type SyncStatus = 'local' | 'connecting' | 'synced' | 'offline' | 'error' | 'full'

export interface AppState {
  ready: boolean
  storageOk: boolean
  sync: SyncStatus
  workouts: Workout[] // finished, newest first
  active: Workout | null
  routines: Routine[]
  custom: CustomExercise[]
  exercises: Map<string, ExerciseInfo>
  body: BodyEntry[] // oldest first
  settings: Settings
  mobility: MobilitySession[] // newest first
  recovery: RecoveryDay[] // newest first
}

const docs = new Map<string, Doc>()
const listeners = new Set<() => void>()
let state: AppState = build()
let storageOk = true
let sync: SyncStatus = 'local'
let ready = false

function build(): AppState {
  const workouts: Workout[] = []
  const actives: Workout[] = []
  const routines: Routine[] = []
  const custom: CustomExercise[] = []
  const body: BodyEntry[] = []
  let settings: Settings | null = null
  const mobility: MobilitySession[] = []
  const recovery: RecoveryDay[] = []
  for (const d of docs.values()) {
    if (d.deleted) continue
    if (d.kind === 'workout') (d.endedAt ? workouts : actives).push(d)
    else if (d.kind === 'routine') routines.push(d)
    else if (d.kind === 'exercise') custom.push(d)
    else if (d.kind === 'body') body.push(...d.entries)
    else if (d.kind === 'settings') settings = d
    else if (d.kind === 'mobility') mobility.push(d)
    else if (d.kind === 'recovery') recovery.push(d)
  }
  mobility.sort((a, b) => b.startedAt - a.startedAt)
  recovery.sort((a, b) => b.date.localeCompare(a.date))
  workouts.sort((a, b) => b.startedAt - a.startedAt)
  actives.sort((a, b) => b.startedAt - a.startedAt)
  routines.sort((a, b) => b.lastUsedAt - a.lastUsedAt || a.name.localeCompare(b.name))
  custom.sort((a, b) => a.name.localeCompare(b.name))
  body.sort((a, b) => a.date.localeCompare(b.date))
  const exercises = new Map<string, ExerciseInfo>(LIBRARY_BY_ID)
  for (const c of custom) exercises.set(c.id, { id: c.id, name: c.name, muscle: c.muscle, equipment: c.equipment, type: c.type, custom: true })
  return {
    ready,
    storageOk,
    sync,
    workouts,
    active: actives[0] ?? null,
    routines,
    custom,
    exercises,
    body,
    settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}), id: 'settings', updatedAt: (settings as Settings | null)?.updatedAt ?? 0 } as Settings,
    mobility,
    recovery,
  }
}

function emit() {
  state = build()
  for (const l of listeners) l()
}

export const getState = () => state
export function useApp() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export const getDoc = <T extends Doc>(id: string) => docs.get(id) as T | undefined

/** Save a document (new or changed). Stamps updatedAt, persists, syncs. */
export function put<T extends Doc>(doc: T) {
  const prev = docs.get(doc.id)
  const next = { ...doc, updatedAt: Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1) } as T
  docs.set(next.id, next)
  persist(next)
  schedulePush(next.id)
  emit()
  return next
}

/** Delete by tombstone, so other devices learn about it too. */
export function remove(id: string) {
  const prev = docs.get(id)
  if (!prev) return
  put({ id, kind: prev.kind, deleted: true, updatedAt: 0 } as Doc)
}

export function exerciseInfo(id: string): ExerciseInfo {
  return state.exercises.get(id) ?? { id, name: 'Deleted exercise', muscle: 'Other', equipment: 'other', type: 'weight' }
}

/* ---------- device storage ---------- */

const idb = new Dexie('lifts')
idb.version(1).stores({ docs: 'id, kind' })

function persist(doc: Doc) {
  if (!storageOk) return
  idb.table('docs').put(doc).catch(() => {
    storageOk = false
    emit()
  })
}

export async function boot() {
  try {
    await idb.open()
    for (const d of (await idb.table('docs').toArray()) as Doc[]) docs.set(d.id, d)
    navigator.storage?.persist?.().catch(() => {})
  } catch {
    storageOk = false
  }
  try {
    await migrateFromV1()
  } catch {
    /* nothing to migrate */
  }
  ready = true
  emit()
  startSync()
}

/** Phase 1 kept numeric tables in a database called "lift-tracker", weights in lb. */
async function migrateFromV1() {
  if (!storageOk || !(await Dexie.exists('lift-tracker'))) return
  const old = new Dexie('lift-tracker')
  old.version(1).stores({ exercises: '++id, &name, muscle', workouts: '++id, startedAt, endedAt', entries: '++id, workoutId, exerciseId', sets: '++id, entryId, workoutId, exerciseId' })
  await old.open()
  type OldEx = { id: number; name: string; muscle: string }
  type OldW = { id: number; name: string; startedAt: number; endedAt: number }
  type OldE = { id: number; workoutId: number; exerciseId: number; position: number }
  type OldS = { id: number; entryId: number; position: number; weight: number | null; reps: number | null; done: boolean; doneAt: number }
  const [exs, ws, es, ss] = await Promise.all([
    old.table('exercises').toArray() as Promise<OldEx[]>,
    old.table('workouts').toArray() as Promise<OldW[]>,
    old.table('entries').toArray() as Promise<OldE[]>,
    old.table('sets').toArray() as Promise<OldS[]>,
  ])
  const exMap = new Map<number, string>()
  for (const e of exs) {
    const lib = matchLibrary(e.name)
    if (lib) exMap.set(e.id, lib.id)
    else {
      const id = `c-legacy-${e.id}`
      exMap.set(e.id, id)
      if (!docs.has(id) && es.some((x) => x.exerciseId === e.id))
        put({ kind: 'exercise', id, updatedAt: 0, name: e.name, muscle: e.muscle || 'Other', equipment: 'other', type: 'weight' } as CustomExercise)
    }
  }
  for (const w of ws) {
    const id = `w-legacy-${w.id}`
    if (docs.has(id)) continue
    const entries = es.filter((e) => e.workoutId === w.id).sort((a, b) => a.position - b.position)
    put({
      kind: 'workout', id, updatedAt: 0, name: w.name, startedAt: w.startedAt, endedAt: w.endedAt, notes: '', routineId: null,
      exercises: entries.map((e) => ({
        id: uid('e'), exerciseId: exMap.get(e.exerciseId) ?? 'x-bench-press', note: '', restSec: 120, supersetId: null,
        sets: ss.filter((s) => s.entryId === e.id).sort((a, b) => a.position - b.position).map((s) => ({
          id: uid('s'), type: 'normal', weight: s.weight == null ? null : s.weight * LB, reps: s.reps, seconds: null, rpe: null, done: s.done, doneAt: s.doneAt,
        })),
      })),
    } as Workout)
  }
  old.close()
}

/* ---------- cloud sync (only inside a Claude artifact) ---------- */

type Remote = {
  doc(id: string): { set(d: Record<string, unknown>): Promise<void> }
  onSnapshot(
    next: (s: { docs: { id: string; data(): Record<string, unknown> | undefined }[]; metadata: { fromCache: boolean } }) => void,
    err: (e: { code: string }) => void,
  ): () => void
}

let remote: Remote | null = null
let remoteReady = false
const remoteAt = new Map<string, number>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const inflight = new Set<string>()
const again = new Set<string>()

function setSync(s: SyncStatus) {
  if (sync !== s) {
    sync = s
    emit()
  }
}

const KINDS = new Set(['workout', 'routine', 'exercise', 'body', 'settings', 'mobility', 'recovery'])

async function startSync() {
  const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude
  if (!claude?.use) return
  setSync('connecting')
  const [db, user] = (await Promise.all([claude.use('db'), claude.use('user')])) as [
    { collection(p: string): Remote } | null,
    { id(): Promise<string | null>; can?(n: string): Promise<boolean | null> } | null,
  ]
  const id = db && user ? await user.id() : null
  // Visitors who may not save to the cloud (signed out, or outside the owner's workspace)
  // keep their log in their own browser instead.
  const canWrite = user?.can ? await user.can('data.write').catch(() => null) : null
  if (!db || !id || canWrite === false) return setSync('local')
  remote = db.collection(`data/users/${id}`)
  const slow = setTimeout(() => !remoteReady && setSync('offline'), 10_000)
  remote.onSnapshot(
    (snap) => {
      let changed = false
      for (const d of snap.docs) {
        const r = d.data() as Doc | undefined
        if (!r || typeof r.id !== 'string' || !KINDS.has(r.kind) || typeof r.updatedAt !== 'number') continue
        remoteAt.set(r.id, r.updatedAt)
        const local = docs.get(r.id)
        if (!local || r.updatedAt > local.updatedAt) {
          const copy = structuredClone(r)
          docs.set(copy.id, copy)
          persist(copy)
          changed = true
        }
      }
      if (!snap.metadata.fromCache && !remoteReady) {
        remoteReady = true
        clearTimeout(slow)
        for (const d of docs.values()) if ((remoteAt.get(d.id) ?? -1) < d.updatedAt) schedulePush(d.id, 0)
        setSync('synced')
      }
      if (changed) emit()
    },
    (e) => {
      clearTimeout(slow)
      if (e?.code === 'invalid_argument' || e?.code === 'not_granted') stopCloud()
      else setSync('error')
    },
  )
}

/** The cloud refused us for good (no write access): carry on with on-device storage only. */
function stopCloud() {
  remote = null
  remoteReady = false
  for (const t of timers.values()) clearTimeout(t)
  setSync('local')
}

function schedulePush(id: string, delay = 900) {
  if (!remote || !remoteReady) return
  clearTimeout(timers.get(id))
  timers.set(id, setTimeout(() => push(id), delay))
}

async function push(id: string, retry = true): Promise<void> {
  if (inflight.has(id)) {
    again.add(id)
    return
  }
  const d = docs.get(id)
  if (!d || !remote || (remoteAt.get(id) ?? -1) >= d.updatedAt) return
  inflight.add(id)
  try {
    await remote.doc(id).set(JSON.parse(JSON.stringify(d)))
    remoteAt.set(id, d.updatedAt)
    if (sync !== 'synced') setSync('synced')
  } catch (e) {
    const code = (e as { code?: string })?.code
    if (code === 'quota_exceeded') setSync('full')
    else if (code === 'invalid_argument' || code === 'not_granted') stopCloud()
    else if (code === 'unavailable' && retry) {
      inflight.delete(id)
      await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1500))
      return push(id, false)
    } else setSync('error')
  } finally {
    inflight.delete(id)
    if (again.delete(id)) push(id)
  }
}

/** For import/reset: replace or add many docs at once. */
export function putMany(list: Doc[]) {
  for (const d of list) {
    const prev = docs.get(d.id)
    const next = { ...d, updatedAt: Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1) } as Doc
    docs.set(next.id, next)
    persist(next)
    schedulePush(next.id, 300)
  }
  emit()
}

export const allDocs = () => [...docs.values()].filter((d) => !d.deleted)

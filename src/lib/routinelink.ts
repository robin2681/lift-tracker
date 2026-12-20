import { createExercise, saveRoutine } from './actions'
import { LIBRARY_BY_ID } from './exercises'
import { getState } from './store'
import type { Equipment, ExerciseType, Routine, SetType } from './types'
import { uid } from './units'

/** A routine packed into a link, so anyone can add it to their own app. */
interface Packed {
  v: 1
  n: string
  e: { i?: string; c?: [name: string, muscle: string, equipment: Equipment, type: ExerciseType]; r: number; s: [SetType, number | null, number | null, number | null][] }[]
}

const b64url = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64url = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

export function packRoutine(r: Routine): string {
  const ex = getState().exercises
  const p: Packed = {
    v: 1,
    n: r.name,
    e: r.exercises.map((e) => {
      const info = ex.get(e.exerciseId)
      const base = LIBRARY_BY_ID.has(e.exerciseId) || !info ? { i: e.exerciseId } : { c: [info.name, info.muscle, info.equipment, info.type] as Packed['e'][number]['c'] }
      return { ...base, r: e.restSec, s: e.sets.map((s) => [s.type, s.weight, s.reps, s.seconds] as Packed['e'][number]['s'][number]) }
    }),
  }
  return b64url(JSON.stringify(p))
}

/** The page address without any hash; empty inside an embedded preview where links can't work. */
export function appUrl() {
  if (window.top !== window.self) return ''
  return location.origin + location.pathname
}

export const routineLink = (r: Routine) => (appUrl() ? `${appUrl()}#r=${packRoutine(r)}` : '')

export interface Incoming {
  name: string
  exercises: { name: string; sets: number; known: boolean; packed: Packed['e'][number] }[]
  raw: Packed
}

export function readIncoming(hash: string): Incoming | null {
  const m = hash.match(/^#r=([\w-]+)/)
  if (!m) return null
  try {
    const p = JSON.parse(unb64url(m[1])) as Packed
    if (p.v !== 1 || !Array.isArray(p.e)) return null
    const ex = getState().exercises
    return {
      name: String(p.n || 'Shared routine').slice(0, 80),
      raw: p,
      exercises: p.e.slice(0, 40).map((e) => {
        const name = e.i ? ex.get(e.i)?.name ?? 'Unknown exercise' : String(e.c?.[0] ?? 'Exercise')
        return { name, sets: e.s?.length ?? 0, known: !!(e.i && ex.has(e.i)), packed: e }
      }),
    }
  } catch {
    return null
  }
}

export function addIncoming(inc: Incoming) {
  const st = getState()
  const byName = new Map([...st.exercises.values()].map((x) => [x.name.toLowerCase(), x.id]))
  const routine: Routine = {
    kind: 'routine', id: uid('r'), updatedAt: 0, name: inc.name, notes: 'Shared with me', lastUsedAt: 0,
    exercises: inc.exercises.flatMap(({ packed: e }) => {
      let id = e.i && st.exercises.has(e.i) ? e.i : null
      if (!id && e.c) id = byName.get(e.c[0].toLowerCase()) ?? createExercise(e.c[0], e.c[1], e.c[2], e.c[3])
      if (!id) return []
      return [{
        id: uid('r'), exerciseId: id, restSec: Number(e.r) || 0, supersetId: null, note: '',
        sets: (e.s ?? []).slice(0, 20).map(([type, weight, reps, seconds]) => ({ type, weight, reps, seconds })),
      }]
    }),
  }
  saveRoutine(routine)
  return routine
}

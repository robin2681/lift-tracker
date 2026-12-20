import { PROGRAMS } from './programs'
import { getDoc, getState, put, remove, exerciseInfo } from './store'
import { lastSession } from './stats'
import type { MobilitySession, RecoveryDay,
  BodyMonth, CustomExercise, Equipment, ExerciseType, Routine, RoutineExercise, RoutineSet, SetEntry, SetType, Settings,
  Workout, WorkoutExercise,
} from './types'
import { uid } from './units'

/* ---------- helpers ---------- */

const blankSet = (p: Partial<SetEntry> = {}): SetEntry => ({
  id: uid('s'), type: 'normal', weight: null, reps: null, seconds: null, rpe: null, done: false, doneAt: 0, ...p,
})

function defaultName() {
  const h = new Date().getHours()
  return h < 5 ? 'Night workout' : h < 12 ? 'Morning workout' : h < 17 ? 'Afternoon workout' : 'Evening workout'
}

/** Sets for an exercise, pre-filled from what you did last time (or from the routine's plan). */
function buildSets(exerciseId: string, plan?: RoutineSet[]): SetEntry[] {
  const last = lastSession(getState().workouts, exerciseId)
  const prev = last?.sets ?? []
  if (plan?.length) {
    // Match planned sets to last session's sets of the same type, in order.
    const byType = new Map<SetType, SetEntry[]>()
    for (const s of prev) byType.set(s.type, [...(byType.get(s.type) ?? []), s])
    const used = new Map<SetType, number>()
    return plan.map((p) => {
      const i = used.get(p.type) ?? 0
      used.set(p.type, i + 1)
      const match = byType.get(p.type)?.[i] ?? byType.get(p.type)?.at(-1)
      return blankSet({
        type: p.type,
        weight: match?.weight ?? p.weight,
        reps: p.reps ?? match?.reps ?? null,
        seconds: p.seconds ?? match?.seconds ?? null,
      })
    })
  }
  if (prev.length) return prev.map((s) => blankSet({ type: s.type, weight: s.weight, reps: s.reps, seconds: s.seconds }))
  return [blankSet()]
}

export function newExercise(exerciseId: string, plan?: RoutineExercise): WorkoutExercise {
  const s = getState().settings
  return {
    id: uid('e'),
    exerciseId,
    note: plan?.note ?? '',
    restSec: plan?.restSec ?? s.defaultRest,
    supersetId: plan?.supersetId ?? null,
    sets: buildSets(exerciseId, plan?.sets),
  }
}

/* ---------- workouts ---------- */

export function startWorkout(opts: { routine?: Routine; copyOf?: Workout } = {}) {
  const st = getState()
  if (st.active) return st.active.id
  const { routine, copyOf } = opts
  let exercises: WorkoutExercise[] = []
  if (routine) exercises = routine.exercises.map((re) => newExercise(re.exerciseId, re))
  else if (copyOf)
    exercises = copyOf.exercises.map((e) =>
      newExercise(e.exerciseId, {
        id: e.id, exerciseId: e.exerciseId, restSec: e.restSec, supersetId: e.supersetId, note: e.note,
        sets: e.sets.map((s) => ({ type: s.type, weight: s.weight, reps: s.reps, seconds: s.seconds })),
      }),
    )
  const w = put<Workout>({
    kind: 'workout', id: uid('w'), updatedAt: 0, name: routine?.name ?? copyOf?.name ?? defaultName(),
    startedAt: Date.now(), endedAt: 0, notes: '', routineId: routine?.id ?? null, exercises,
  })
  if (routine) put({ ...routine, lastUsedAt: Date.now() })
  return w.id
}

export function updateWorkout(id: string, fn: (w: Workout) => void) {
  const cur = getDoc<Workout>(id)
  if (!cur || cur.deleted) return
  const draft = structuredClone(cur)
  fn(draft)
  put(draft)
}

export function updateSet(workoutId: string, exId: string, setId: string, changes: Partial<SetEntry>) {
  updateWorkout(workoutId, (w) => {
    const s = w.exercises.find((e) => e.id === exId)?.sets.find((x) => x.id === setId)
    if (s) Object.assign(s, changes)
  })
}

export function addSet(workoutId: string, exId: string) {
  updateWorkout(workoutId, (w) => {
    const ex = w.exercises.find((e) => e.id === exId)
    if (!ex) return
    const prev = [...ex.sets].reverse().find((s) => s.type !== 'warmup') ?? ex.sets.at(-1)
    const last = lastSession(getState().workouts, ex.exerciseId, w.id)
    const fromLast = last?.sets.filter((s) => s.type !== 'warmup')[ex.sets.filter((s) => s.type !== 'warmup').length]
    ex.sets.push(blankSet({
      weight: prev?.weight ?? fromLast?.weight ?? null,
      reps: prev?.reps ?? fromLast?.reps ?? null,
      seconds: prev?.seconds ?? fromLast?.seconds ?? null,
    }))
  })
}

export function addExercises(workoutId: string, ids: string[]) {
  updateWorkout(workoutId, (w) => {
    for (const id of ids) w.exercises.push(newExercise(id))
  })
}

export function finishWorkout(id: string, opts: { updateRoutine?: boolean; saveAsRoutine?: boolean }) {
  const w = getDoc<Workout>(id)
  if (!w) return null
  const kept: Workout = structuredClone(w)
  kept.exercises = kept.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.length)
  if (!kept.exercises.length) {
    remove(id)
    return null
  }
  kept.endedAt = Date.now()
  put(kept)
  if (opts.updateRoutine && kept.routineId) {
    const r = getDoc<Routine>(kept.routineId)
    if (r && !r.deleted) put({ ...r, exercises: routineExercisesFrom(kept) })
  }
  if (opts.saveAsRoutine) saveWorkoutAsRoutine(kept)
  return kept.id
}

/** Did the session's structure drift from its routine (exercises, order or set counts)? */
export function routineChanged(w: Workout) {
  if (!w.routineId) return false
  const r = getDoc<Routine>(w.routineId)
  if (!r || r.deleted) return false
  const done = w.exercises.map((e) => ({ id: e.exerciseId, n: e.sets.filter((s) => s.done).length })).filter((x) => x.n)
  if (done.length !== r.exercises.length) return true
  return done.some((x, i) => x.id !== r.exercises[i].exerciseId || x.n !== r.exercises[i].sets.length)
}

function routineExercisesFrom(w: Workout): RoutineExercise[] {
  return w.exercises
    .filter((e) => e.sets.some((s) => s.done || !w.endedAt))
    .map((e) => ({
      id: uid('r'), exerciseId: e.exerciseId, restSec: e.restSec, supersetId: e.supersetId, note: e.note,
      sets: e.sets.filter((s) => s.done || !w.endedAt).map((s) => ({ type: s.type, weight: s.weight, reps: s.reps, seconds: s.seconds })),
    }))
}

export function saveWorkoutAsRoutine(w: Workout) {
  return put<Routine>({
    kind: 'routine', id: uid('r'), updatedAt: 0, name: w.name, notes: '', lastUsedAt: Date.now(),
    exercises: routineExercisesFrom(w),
  })
}

export const discardWorkout = (id: string) => remove(id)
export const deleteWorkout = (id: string) => remove(id)

/* ---------- routines ---------- */

export function saveRoutine(r: Routine) {
  return put(r)
}
export const deleteRoutine = (id: string) => remove(id)

export function blankRoutine(): Routine {
  return { kind: 'routine', id: uid('r'), updatedAt: 0, name: '', notes: '', exercises: [], lastUsedAt: 0 }
}

export function routineExercise(exerciseId: string, sets = 3, reps: number | null = 10): RoutineExercise {
  const info = exerciseInfo(exerciseId)
  return {
    id: uid('r'), exerciseId, restSec: getState().settings.defaultRest, supersetId: null, note: '',
    sets: Array.from({ length: sets }, () => ({
      type: 'normal' as SetType, weight: null, reps: info.type === 'time' ? null : reps, seconds: info.type === 'time' ? 45 : null,
    })),
  }
}

export function copyProgram(key: string) {
  const p = PROGRAMS.find((x) => x.key === key)
  if (!p) return null
  return put<Routine>({
    kind: 'routine', id: uid('r'), updatedAt: 0, name: p.name, notes: p.blurb, lastUsedAt: 0,
    exercises: p.exercises.map((e) => ({
      id: uid('r'), exerciseId: e.id, restSec: e.rest, supersetId: null, note: '',
      sets: Array.from({ length: e.sets }, () => ({ type: 'normal' as SetType, weight: null, reps: e.reps, seconds: e.seconds ?? null })),
    })),
  })
}

/* ---------- exercises ---------- */

export function createExercise(name: string, muscle: string, equipment: Equipment, type: ExerciseType) {
  const clean = name.trim().replace(/\s+/g, ' ')
  const existing = [...getState().exercises.values()].find((e) => e.name.toLowerCase() === clean.toLowerCase())
  if (existing) return existing.id
  return put<CustomExercise>({ kind: 'exercise', id: uid('c'), updatedAt: 0, name: clean, muscle, equipment, type }).id
}

export function updateExercise(id: string, changes: Partial<CustomExercise>) {
  const cur = getDoc<CustomExercise>(id)
  if (cur && !cur.deleted) put({ ...cur, ...changes })
}
export const deleteExercise = (id: string) => remove(id)

/* ---------- body weight ---------- */

export function logBodyWeight(date: string, kg: number) {
  const id = `body-${date.slice(0, 7)}`
  const cur = getDoc<BodyMonth>(id)
  const entries = (cur && !cur.deleted ? cur.entries : []).filter((e) => e.date !== date)
  entries.push({ date, kg })
  entries.sort((a, b) => a.date.localeCompare(b.date))
  put<BodyMonth>({ kind: 'body', id, updatedAt: 0, entries })
}

export function deleteBodyWeight(date: string) {
  const id = `body-${date.slice(0, 7)}`
  const cur = getDoc<BodyMonth>(id)
  if (!cur || cur.deleted) return
  put({ ...cur, entries: cur.entries.filter((e) => e.date !== date) })
}

/* ---------- settings ---------- */

export function updateSettings(changes: Partial<Settings>) {
  put<Settings>({ ...getState().settings, ...changes, kind: 'settings', id: 'settings' })
}

/* ---------- mobility ---------- */

export function logMobility(routineId: string, name: string, startedAt: number, seconds: number, moves: number) {
  return put<MobilitySession>({ kind: 'mobility', id: uid('m'), updatedAt: 0, routineId, name, startedAt, seconds: Math.round(seconds), moves })
}
export const deleteMobility = (id: string) => remove(id)

/* ---------- recovery ---------- */

const recoveryId = (date: string) => `rec-${date}`

function recoveryDay(date: string): RecoveryDay {
  const cur = getDoc<RecoveryDay>(recoveryId(date))
  return cur && !cur.deleted
    ? cur
    : { kind: 'recovery', id: recoveryId(date), updatedAt: 0, date, sleepHours: null, sleepQuality: null, energy: null, soreness: null, stress: null, activities: [] }
}

export type CheckIn = Pick<RecoveryDay, 'sleepHours' | 'sleepQuality' | 'energy' | 'soreness' | 'stress' | 'whoop'>

export function saveCheckIn(date: string, c: CheckIn) {
  put<RecoveryDay>({ ...recoveryDay(date), ...c })
}

export function logRecovery(date: string, type: string, minutes: number, at = Date.now()) {
  const d = recoveryDay(date)
  put<RecoveryDay>({ ...d, activities: [...d.activities, { id: uid('a'), type, minutes: Math.max(1, Math.round(minutes)), at }] })
}

export function deleteRecovery(date: string, activityId: string) {
  const d = recoveryDay(date)
  put<RecoveryDay>({ ...d, activities: d.activities.filter((a) => a.id !== activityId) })
}

import Dexie, { type EntityTable } from 'dexie'

export interface Exercise {
  id: number
  name: string
  muscle: string
  custom: boolean
}

export interface Workout {
  id: number
  name: string
  startedAt: number
  /** 0 while the workout is in progress */
  endedAt: number
}

/** One exercise inside one workout, in order. */
export interface Entry {
  id: number
  workoutId: number
  exerciseId: number
  position: number
}

export interface WorkSet {
  id: number
  entryId: number
  workoutId: number
  exerciseId: number
  position: number
  weight: number | null
  reps: number | null
  done: boolean
  doneAt: number
}

export const db = new Dexie('lift-tracker') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  entries: EntityTable<Entry, 'id'>
  sets: EntityTable<WorkSet, 'id'>
}

db.version(1).stores({
  exercises: '++id, &name, muscle',
  workouts: '++id, startedAt, endedAt',
  entries: '++id, workoutId, exerciseId',
  sets: '++id, entryId, workoutId, exerciseId',
})

const STARTER_EXERCISES: [string, string][] = [
  ['Bench Press', 'Chest'], ['Incline Bench Press', 'Chest'], ['Incline Dumbbell Press', 'Chest'],
  ['Dumbbell Bench Press', 'Chest'], ['Chest Fly', 'Chest'], ['Push-up', 'Chest'], ['Dip', 'Chest'],
  ['Squat', 'Legs'], ['Front Squat', 'Legs'], ['Leg Press', 'Legs'], ['Romanian Deadlift', 'Legs'],
  ['Bulgarian Split Squat', 'Legs'], ['Leg Extension', 'Legs'], ['Leg Curl', 'Legs'],
  ['Hip Thrust', 'Legs'], ['Calf Raise', 'Legs'],
  ['Deadlift', 'Back'], ['Pull-up', 'Back'], ['Chin-up', 'Back'], ['Lat Pulldown', 'Back'],
  ['Barbell Row', 'Back'], ['Dumbbell Row', 'Back'], ['Seated Cable Row', 'Back'], ['Face Pull', 'Back'],
  ['Overhead Press', 'Shoulders'], ['Dumbbell Shoulder Press', 'Shoulders'],
  ['Lateral Raise', 'Shoulders'], ['Rear Delt Fly', 'Shoulders'], ['Shrug', 'Shoulders'],
  ['Barbell Curl', 'Arms'], ['Dumbbell Curl', 'Arms'], ['Hammer Curl', 'Arms'],
  ['Triceps Pushdown', 'Arms'], ['Skull Crusher', 'Arms'], ['Overhead Triceps Extension', 'Arms'],
  ['Plank', 'Core'], ['Hanging Leg Raise', 'Core'], ['Cable Crunch', 'Core'],
]

db.on('populate', (tx) => {
  tx.table('exercises').bulkAdd(STARTER_EXERCISES.map(([name, muscle]) => ({ name, muscle, custom: false })))
})

export const MUSCLES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Other']

/* ---------- queries ---------- */

export async function getActiveWorkout() {
  return db.workouts.where('endedAt').equals(0).first()
}

/** Done sets of the most recent *finished* workout that included this exercise. */
export async function getLastSession(exerciseId: number, excludeWorkoutId?: number) {
  const sets = await db.sets.where('exerciseId').equals(exerciseId).filter((s) => s.done && s.workoutId !== excludeWorkoutId).toArray()
  if (!sets.length) return null
  const workoutIds = [...new Set(sets.map((s) => s.workoutId))]
  const workouts = (await db.workouts.bulkGet(workoutIds)).filter((w): w is Workout => !!w && w.endedAt > 0)
  if (!workouts.length) return null
  const last = workouts.reduce((a, b) => (b.startedAt > a.startedAt ? b : a))
  return {
    workout: last,
    sets: sets.filter((s) => s.workoutId === last.id).sort((a, b) => a.position - b.position),
  }
}

/* ---------- mutations ---------- */

export async function startWorkout() {
  const active = await getActiveWorkout()
  if (active) return active.id
  const h = new Date().getHours()
  const name = h < 12 ? 'Morning workout' : h < 17 ? 'Afternoon workout' : 'Evening workout'
  return db.workouts.add({ name, startedAt: Date.now(), endedAt: 0 } as Workout)
}

export async function addExercise(workoutId: number, exerciseId: number) {
  return db.transaction('rw', db.entries, db.sets, db.workouts, async () => {
    const position = await db.entries.where('workoutId').equals(workoutId).count()
    const entryId = await db.entries.add({ workoutId, exerciseId, position } as Entry)
    // Pre-fill with exactly what you did last time, so most sets are a single tap.
    const last = await getLastSession(exerciseId, workoutId)
    const template = last?.sets.length ? last.sets : [{ weight: null, reps: null }]
    await db.sets.bulkAdd(
      template.map((s, i) => ({ entryId, workoutId, exerciseId, position: i, weight: s.weight, reps: s.reps, done: false, doneAt: 0 }) as WorkSet),
    )
    return entryId
  })
}

export async function addSet(entry: Entry) {
  const sets = await db.sets.where('entryId').equals(entry.id).sortBy('position')
  const prev = sets[sets.length - 1]
  const last = await getLastSession(entry.exerciseId, entry.workoutId)
  const fromLast = last?.sets[sets.length]
  await db.sets.add({
    entryId: entry.id,
    workoutId: entry.workoutId,
    exerciseId: entry.exerciseId,
    position: (prev?.position ?? -1) + 1,
    weight: fromLast?.weight ?? prev?.weight ?? null,
    reps: fromLast?.reps ?? prev?.reps ?? null,
    done: false,
    doneAt: 0,
  } as WorkSet)
}

export const updateSet = (id: number, changes: Partial<WorkSet>) => db.sets.update(id, changes)
export const deleteSet = (id: number) => db.sets.delete(id)

export async function removeEntry(entryId: number) {
  await db.transaction('rw', db.entries, db.sets, async () => {
    await db.sets.where('entryId').equals(entryId).delete()
    await db.entries.delete(entryId)
  })
}

export async function createExercise(name: string, muscle = 'Other') {
  const clean = name.trim().replace(/\s+/g, ' ')
  const existing = await db.exercises.where('name').equalsIgnoreCase(clean).first()
  if (existing) return existing.id
  return db.exercises.add({ name: clean, muscle, custom: true } as Exercise)
}

/** Ends the workout. Unticked sets and empty exercises are dropped; an empty workout is deleted. */
export async function finishWorkout(workoutId: number) {
  return db.transaction('rw', db.workouts, db.entries, db.sets, async () => {
    await db.sets.where('workoutId').equals(workoutId).filter((s) => !s.done).delete()
    const kept = new Set((await db.sets.where('workoutId').equals(workoutId).toArray()).map((s) => s.entryId))
    await db.entries.where('workoutId').equals(workoutId).filter((e) => !kept.has(e.id)).delete()
    if (!kept.size) {
      await db.workouts.delete(workoutId)
      return false
    }
    await db.workouts.update(workoutId, { endedAt: Date.now() })
    return true
  })
}

export async function discardWorkout(workoutId: number) {
  await db.transaction('rw', db.workouts, db.entries, db.sets, async () => {
    await db.sets.where('workoutId').equals(workoutId).delete()
    await db.entries.where('workoutId').equals(workoutId).delete()
    await db.workouts.delete(workoutId)
  })
}

/* ---------- formatting ---------- */

export const UNIT = 'lb'

export function fmtNum(n: number | null | undefined) {
  if (n == null) return '–'
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')
}

export function fmtDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

export function fmtDurationShort(ms: number) {
  const m = Math.round(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`
}

export function fmtDate(ts: number, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(ts).toLocaleDateString(undefined, opts)
}

export function volume(sets: Pick<WorkSet, 'weight' | 'reps'>[]) {
  return sets.reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0)
}

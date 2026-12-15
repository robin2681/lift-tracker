import type { ExerciseInfo, SetEntry, Unit, Workout, WorkoutExercise } from './types'
import { e1rm, fromDisplay, increment, roundLoadable, startOfWeek, toDisplay } from './units'

export type PRKind = 'weight' | 'e1rm' | 'volume' | 'reps' | 'time'
export const PR_LABEL: Record<PRKind, string> = {
  weight: 'Heaviest', e1rm: 'Est. 1RM', volume: 'Set volume', reps: 'Most reps', time: 'Longest',
}

export const isWorking = (s: SetEntry) => s.done && s.type !== 'warmup'
export const working = (ex: WorkoutExercise) => ex.sets.filter(isWorking)

export function setVolume(s: Pick<SetEntry, 'weight' | 'reps'>) {
  return (s.weight ?? 0) * (s.reps ?? 0)
}
export function workoutVolume(w: Workout) {
  let v = 0
  for (const ex of w.exercises) for (const s of working(ex)) v += setVolume(s)
  return v
}
export function workoutSetCount(w: Workout) {
  return w.exercises.reduce((n, ex) => n + working(ex).length, 0)
}

/* ---------- records ---------- */

export interface Best {
  value: number
  setId: string
  workoutId: string
  date: number
  weight: number | null
  reps: number | null
  seconds: number | null
}

export interface Records {
  weight?: Best
  e1rm?: Best
  volume?: Best
  reps?: Best
  time?: Best
  sessionVolume?: Best
  repMaxes: Map<number, Best> // heaviest weight lifted for exactly N reps
}

function metric(kind: PRKind, s: SetEntry) {
  switch (kind) {
    case 'weight': return s.reps ? s.weight ?? 0 : 0
    case 'e1rm': return e1rm(s.weight ?? 0, s.reps ?? 0)
    case 'volume': return setVolume(s)
    case 'reps': return s.reps ?? 0
    case 'time': return s.seconds ?? 0
  }
}

export function kindsFor(type: ExerciseInfo['type']): PRKind[] {
  return type === 'weight' ? ['weight', 'e1rm', 'volume'] : type === 'bodyweight' ? ['reps', 'weight'] : ['time']
}

const toBest = (value: number, s: SetEntry, w: Workout): Best => ({
  value, setId: s.id, workoutId: w.id, date: w.startedAt, weight: s.weight, reps: s.reps, seconds: s.seconds,
})

/**
 * Walk all finished workouts oldest → newest. A set earns a PR badge when it beats every
 * earlier workout (the first time you do an exercise sets the baseline, it is not a PR).
 * Only the best set of a workout gets each badge.
 */
export function analyse(workouts: Workout[], typeOf: (id: string) => ExerciseInfo['type']) {
  const records = new Map<string, Records>()
  const prs = new Map<string, PRKind[]>()
  const chronological = [...workouts].sort((a, b) => a.startedAt - b.startedAt)
  for (const w of chronological) {
    for (const ex of w.exercises) {
      const sets = working(ex)
      if (!sets.length) continue
      const rec: Records = records.get(ex.exerciseId) ?? { repMaxes: new Map() }
      const first = !records.has(ex.exerciseId)
      for (const kind of kindsFor(typeOf(ex.exerciseId))) {
        let best: SetEntry | null = null
        for (const s of sets) if (metric(kind, s) > (best ? metric(kind, best) : 0)) best = s
        if (!best) continue
        const v = metric(kind, best)
        if (!rec[kind] || v > rec[kind]!.value + 1e-9) {
          if (!first && rec[kind]) prs.set(best.id, [...(prs.get(best.id) ?? []), kind])
          rec[kind] = toBest(v, best, w)
        }
      }
      const sv = sets.reduce((n, s) => n + setVolume(s), 0)
      if (sv > (rec.sessionVolume?.value ?? 0)) rec.sessionVolume = toBest(sv, sets[0], w)
      for (const s of sets) {
        if (!s.reps || !s.weight || s.reps > 12) continue
        const cur = rec.repMaxes.get(s.reps)
        if (!cur || s.weight > cur.value) rec.repMaxes.set(s.reps, toBest(s.weight, s, w))
      }
      records.set(ex.exerciseId, rec)
    }
  }
  return { records, prs }
}

/** PRs for the workout in progress, measured against finished workouts. */
export function livePRs(active: Workout, records: Map<string, Records>, typeOf: (id: string) => ExerciseInfo['type']) {
  const out = new Map<string, PRKind[]>()
  for (const ex of active.exercises) {
    const rec = records.get(ex.exerciseId)
    if (!rec) continue
    const sets = working(ex)
    for (const kind of kindsFor(typeOf(ex.exerciseId))) {
      let best: SetEntry | null = null
      for (const s of sets) if (metric(kind, s) > (best ? metric(kind, best) : 0)) best = s
      if (best && rec[kind] && metric(kind, best) > rec[kind]!.value + 1e-9) out.set(best.id, [...(out.get(best.id) ?? []), kind])
    }
  }
  return out
}

/* ---------- history lookups ---------- */

export function lastSession(workouts: Workout[], exerciseId: string, excludeId?: string) {
  for (const w of workouts) {
    if (w.id === excludeId) continue
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.done))
    if (ex) return { workout: w, exercise: ex, sets: ex.sets.filter((s) => s.done) }
  }
  return null
}

export function sessionsFor(workouts: Workout[], exerciseId: string) {
  const out: { workout: Workout; sets: SetEntry[] }[] = []
  for (const w of workouts) {
    const sets = w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((s) => s.done))
    if (sets.length) out.push({ workout: w, sets })
  }
  return out // newest first, like `workouts`
}

/* ---------- progressive overload ---------- */

export interface Suggestion {
  text: string
  detail: string
  weight: number | null // kg
  reps: number | null
  seconds: number | null
}

/**
 * Double progression: if every working set last time hit its reps at one weight,
 * go up one loadable step; otherwise repeat the weight and chase the missing reps.
 */
export function suggest(
  workouts: Workout[], info: ExerciseInfo, unit: Unit, excludeId: string, targetReps?: number | null,
): Suggestion | null {
  const last = lastSession(workouts, info.id, excludeId)
  if (!last) return null
  const sets = last.sets.filter((s) => s.type === 'normal')
  if (!sets.length) return null

  if (info.type === 'time') {
    const best = Math.max(...sets.map((s) => s.seconds ?? 0))
    if (!best) return null
    return { text: `Try ${best + 5}s`, detail: `Longest last time was ${best}s`, weight: null, reps: null, seconds: best + 5 }
  }

  const goal = targetReps ?? Math.max(...sets.map((s) => s.reps ?? 0))
  const hitAll = sets.every((s) => (s.reps ?? 0) >= goal)
  const easyEnough = sets.every((s) => s.rpe == null || s.rpe <= 9)

  if (info.type === 'bodyweight' && !sets.some((s) => s.weight)) {
    const low = Math.min(...sets.map((s) => s.reps ?? 0))
    return hitAll && easyEnough
      ? { text: `Try ${goal + 1} reps`, detail: `You hit ${goal} on every set`, weight: null, reps: goal + 1, seconds: null }
      : { text: `Aim for ${goal} reps every set`, detail: `Lowest set was ${low}`, weight: null, reps: goal, seconds: null }
  }

  const top = Math.max(...sets.map((s) => s.weight ?? 0))
  const topDisp = toDisplay(top, unit)
  const sameWeight = sets.every((s) => Math.abs((s.weight ?? 0) - top) < 0.05)
  if (hitAll && sameWeight && easyEnough) {
    const step = increment(info.equipment, unit)
    let next = roundLoadable(topDisp + step, info.equipment, unit)
    if (next <= topDisp + 0.01) next = Math.round((topDisp + step) * 10) / 10
    const nextKg = fromDisplay(next, unit)
    return {
      text: `Go up to ${next} ${unit} × ${goal}`,
      detail: sets.length > 1 ? `Last time: all ${sets.length} sets of ${goal} at ${Math.round(topDisp * 10) / 10} ${unit}` : `Last time: ${goal} reps at ${Math.round(topDisp * 10) / 10} ${unit}`,
      weight: nextKg, reps: goal, seconds: null,
    }
  }
  return {
    text: `Stay at ${Math.round(topDisp * 10) / 10} ${unit}, aim for ${goal} reps`,
    detail: 'Hit every set, then add weight next time',
    weight: top, reps: goal, seconds: null,
  }
}

/* ---------- warm-ups ---------- */

/** Classic ramp: empty bar, then 40 / 60 / 80 % of the first working weight. */
export function warmupSets(workKg: number, info: ExerciseInfo, unit: Unit, barDisplay: number) {
  const work = toDisplay(workKg, unit)
  const isBar = info.equipment === 'barbell'
  const steps: [number, number][] = [[0.4, 5], [0.6, 3], [0.8, 2]]
  const out: { weight: number; reps: number }[] = []
  if (isBar && work > barDisplay * 1.5) out.push({ weight: barDisplay, reps: 10 })
  for (const [pct, reps] of steps) {
    const w = roundLoadable(work * pct, info.equipment, unit)
    if (w <= 0 || w >= work || (isBar && w <= barDisplay) || out.some((o) => o.weight === w)) continue
    out.push({ weight: w, reps })
  }
  return out.map((o) => ({ weight: fromDisplay(o.weight, unit), reps: o.reps }))
}

/* ---------- weekly / muscle summaries ---------- */

export function weeks(workouts: Workout[], count: number) {
  const now = startOfWeek()
  const out = Array.from({ length: count }, (_, i) => {
    const d = new Date(now)
    d.setDate(d.getDate() - 7 * (count - 1 - i))
    return { start: d.getTime(), volume: 0, workouts: 0, sets: 0, minutes: 0 }
  })
  for (const w of workouts) {
    const i = out.findIndex((x, j) => w.startedAt >= x.start && (j === out.length - 1 || w.startedAt < out[j + 1].start))
    if (i < 0) continue
    out[i].workouts++
    out[i].volume += workoutVolume(w)
    out[i].sets += workoutSetCount(w)
    out[i].minutes += Math.round((w.endedAt - w.startedAt) / 60000)
  }
  return out
}

/** Consecutive weeks (ending this week or last week) with at least one workout. */
export function weekStreak(workouts: Workout[]) {
  const set = new Set(workouts.map((w) => startOfWeek(w.startedAt)))
  let cur = startOfWeek()
  if (!set.has(cur)) {
    const d = new Date(cur)
    d.setDate(d.getDate() - 7)
    cur = d.getTime()
  }
  let n = 0
  while (set.has(cur)) {
    n++
    const d = new Date(cur)
    d.setDate(d.getDate() - 7)
    cur = startOfWeek(d.getTime() + 3 * 864e5) // re-anchor across DST shifts
  }
  return n
}

export function muscleSets(workouts: Workout[], since: number, muscleOf: (id: string) => string) {
  const m = new Map<string, number>()
  for (const w of workouts) {
    if (w.startedAt < since) continue
    for (const ex of w.exercises) {
      const n = working(ex).length
      if (n) m.set(muscleOf(ex.exerciseId), (m.get(muscleOf(ex.exerciseId)) ?? 0) + n)
    }
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

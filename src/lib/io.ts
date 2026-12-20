import { matchLibrary } from './exercises'
import { allDocs, getState, putMany, exerciseInfo } from './store'
import type { CustomExercise, Doc, SetEntry, SetType, Unit, Workout, WorkoutExercise } from './types'
import { fmtW, isoOf, LB, toDisplay, uid } from './units'

/* ---------- export ---------- */

export function backupJSON() {
  return JSON.stringify({ app: 'lift-tracker', version: 2, exportedAt: new Date().toISOString(), docs: allDocs() }, null, 1)
}

const q = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function setsCSV() {
  const { workouts, settings } = getState()
  const u = settings.unit
  const rows = [['Date', 'Workout Name', 'Duration (min)', 'Exercise Name', 'Set Order', 'Set Type', `Weight (${u})`, 'Reps', 'Seconds', 'RPE', 'Notes', 'Workout Notes']]
  for (const w of [...workouts].reverse()) {
    const date = `${isoOf(w.startedAt)} ${new Date(w.startedAt).toTimeString().slice(0, 8)}`
    const dur = Math.round((w.endedAt - w.startedAt) / 60000)
    for (const ex of w.exercises)
      ex.sets.forEach((s, i) =>
        rows.push([date, w.name, String(dur), exerciseInfo(ex.exerciseId).name, String(i + 1), s.type, fmtW(s.weight, u), s.reps ?? '', s.seconds ?? '', s.rpe ?? '', ex.note, w.notes].map(String)),
      )
  }
  return rows.map((r) => r.map(q).join(',')).join('\n')
}

/**
 * Save a file: through the artifact's download capability when present, else the iPhone share sheet,
 * else a normal download. Inside a page that can't download (e.g. a shared link), copy the text instead.
 * Returns 'copied' when it fell back to the clipboard.
 */
export async function saveFile(filename: string, data: string | Blob, type: string): Promise<'saved' | 'copied'> {
  const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude
  const dl = claude?.use ? ((await claude.use('downloads')) as { save(o: { filename: string; data: Blob | string }): Promise<unknown> } | null) : null
  if (dl) {
    await dl.save({ filename, data: typeof data === 'string' ? new Blob([data], { type }) : data })
    return 'saved'
  }
  if (window.top !== window.self && typeof data === 'string') {
    await navigator.clipboard.writeText(data)
    return 'copied'
  }
  // iPhone home-screen apps can't download files directly; the share sheet offers "Save to Files".
  const file = new File([data], filename, { type })
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return 'saved'
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'saved'
}

/* ---------- import ---------- */

export function parseCSV(text: string): string[][] {
  const firstLine = text.slice(0, text.indexOf('\n') + 1 || undefined)
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === delim) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "2024-03-05 18:02:11", "2024-03-05T18:02", "5 Mar 2024, 18:02" → local timestamp */
export function parseDate(s: string): number | null {
  s = s.trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 12), +(m[5] ?? 0), +(m[6] ?? 0)).getTime()
  m = s.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})/)
  if (m) {
    const mo = MONTHS.indexOf(m[2].toLowerCase())
    if (mo >= 0) return new Date(+m[3], mo, +m[1], +m[4], +m[5]).getTime()
  }
  const t = Date.parse(s)
  return Number.isFinite(t) ? t : null
}

/** "1h 5m", "45m", "3600" → minutes */
function parseDuration(s: string) {
  if (!s) return 60
  if (/^\d+$/.test(s.trim())) return Math.round(+s / 60) || 60
  const h = +(s.match(/(\d+)\s*h/)?.[1] ?? 0)
  const m = +(s.match(/(\d+)\s*m(?!s)/)?.[1] ?? 0)
  return h * 60 + m || 60
}

function setTypeOf(order: string, typeCol: string): SetType {
  const t = (typeCol || order).toLowerCase()
  if (t.startsWith('w')) return 'warmup'
  if (t.startsWith('d')) return 'drop'
  if (t.startsWith('f')) return 'failure'
  return 'normal'
}

export interface ImportResult {
  workouts: number
  sets: number
  newExercises: string[]
  skipped: number
}

/**
 * Reads workout CSVs from other loggers: one row per set, with columns for date, workout name,
 * exercise name, weight and reps (Strong- and Hevy-style exports both look like this).
 * `fileUnit` says what unit plain "Weight" columns are in.
 */
export function importCSV(text: string, fileUnit: Unit, dryRun = false): ImportResult {
  const rows = parseCSV(text)
  if (rows.length < 2) throw new Error('That file has no rows.')
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/^﻿/, ''))
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h === n || h.startsWith(n)))
  const c = {
    date: col('date', 'start_time', 'start time'),
    end: col('end_time', 'end time'),
    name: col('workout name', 'title', 'workout'),
    duration: col('duration'),
    exercise: col('exercise name', 'exercise_title', 'exercise'),
    order: col('set order', 'set_index'),
    type: col('set type', 'set_type'),
    kg: col('weight_kg', 'weight (kg)'),
    lb: col('weight_lbs', 'weight_lb', 'weight (lb'),
    weight: col('weight'),
    reps: col('reps'),
    seconds: col('seconds', 'duration_seconds'),
    rpe: col('rpe'),
    note: col('notes', 'exercise_notes'),
    wnote: col('workout notes', 'description'),
  }
  if (c.date < 0 || c.exercise < 0) throw new Error('Couldn’t find “Date” and “Exercise” columns in that file.')

  const st = getState()
  const known = new Map([...st.exercises.values()].map((e) => [e.name.toLowerCase(), e.id]))
  const newEx = new Map<string, CustomExercise>()
  const exId = (name: string) => {
    const k = name.trim().toLowerCase()
    const hit = known.get(k) ?? matchLibrary(name)?.id
    if (hit) return hit
    if (!newEx.has(k)) newEx.set(k, { kind: 'exercise', id: uid('c'), updatedAt: 0, name: name.trim(), muscle: 'Other', equipment: 'other', type: 'weight' })
    return newEx.get(k)!.id
  }
  const existing = new Set(st.workouts.map((w) => `${Math.round(w.startedAt / 60000)}|${w.name.toLowerCase()}`))
  const workouts = new Map<string, Workout>()
  let sets = 0
  let skipped = 0

  for (const r of rows.slice(1)) {
    const get = (i: number) => (i >= 0 ? (r[i] ?? '').trim() : '')
    const start = parseDate(get(c.date))
    const exName = get(c.exercise)
    if (!start || !exName) { skipped++; continue }
    const name = get(c.name) || 'Imported workout'
    const key = `${start}|${name}`
    if (existing.has(`${Math.round(start / 60000)}|${name.toLowerCase()}`)) { skipped++; continue }
    let w = workouts.get(key)
    if (!w) {
      const endTs = c.end >= 0 ? parseDate(get(c.end)) : null
      w = {
        kind: 'workout', id: uid('w'), updatedAt: 0, name, startedAt: start,
        endedAt: endTs && endTs > start ? endTs : start + parseDuration(get(c.duration)) * 60000,
        notes: get(c.wnote), routineId: null, exercises: [],
      }
      workouts.set(key, w)
    }
    const id = exId(exName)
    let ex: WorkoutExercise | undefined = w.exercises.at(-1)
    if (!ex || ex.exerciseId !== id) {
      ex = { id: uid('e'), exerciseId: id, note: get(c.note), restSec: st.settings.defaultRest, supersetId: null, sets: [] }
      w.exercises.push(ex)
    }
    const num = (i: number) => {
      const v = parseFloat(get(i).replace(',', '.'))
      return Number.isFinite(v) ? v : null
    }
    let weight: number | null = null
    if (c.kg >= 0 && num(c.kg) != null) weight = num(c.kg)
    else if (c.lb >= 0 && num(c.lb) != null) weight = num(c.lb)! * LB
    else if (c.weight >= 0 && num(c.weight) != null) weight = fileUnit === 'lb' ? num(c.weight)! * LB : num(c.weight)
    const reps = num(c.reps)
    const seconds = num(c.seconds)
    if (!weight && !reps && !seconds) { skipped++; continue }
    const s: SetEntry = {
      id: uid('s'), type: setTypeOf(get(c.order), get(c.type)), weight: weight || null, reps: reps ? Math.round(reps) : null,
      seconds: seconds || null, rpe: num(c.rpe), done: true, doneAt: start,
    }
    ex.sets.push(s)
    sets++
  }
  // Exercises with seconds but no reps are timed; with reps but no weight are bodyweight.
  for (const e of newEx.values()) {
    const all = [...workouts.values()].flatMap((w) => w.exercises.filter((x) => x.exerciseId === e.id).flatMap((x) => x.sets))
    if (all.length && all.every((s) => !s.reps && s.seconds)) e.type = 'time'
    else if (all.length && all.every((s) => !s.weight)) { e.type = 'bodyweight'; e.equipment = 'bodyweight' }
  }
  const list = [...workouts.values()].filter((w) => w.exercises.length)
  if (!dryRun) putMany([...newEx.values(), ...list] as Doc[])
  return { workouts: list.length, sets, newExercises: [...newEx.values()].map((e) => e.name), skipped }
}

export function importBackup(text: string) {
  const data = JSON.parse(text) as { app?: string; docs?: Doc[] }
  if (data.app !== 'lift-tracker' || !Array.isArray(data.docs)) throw new Error('That isn’t a Lift tracker backup.')
  const ok = data.docs.filter((d) => d && typeof d.id === 'string' && ['workout', 'routine', 'exercise', 'body', 'settings', 'mobility', 'recovery'].includes(d.kind))
  putMany(ok)
  return ok.length
}

export const unitLabel = (kg: number, u: Unit) => `${Math.round(toDisplay(kg, u))} ${u}`

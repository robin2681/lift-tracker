import type { Equipment, Unit } from './types'

export const LB = 0.45359237

export const toDisplay = (kg: number, unit: Unit) => (unit === 'lb' ? kg / LB : kg)
export const fromDisplay = (v: number, unit: Unit) => (unit === 'lb' ? v * LB : v)

/** 61.235 → "61.2", 135.0000001 → "135" */
export function fmt(n: number | null | undefined, digits = 1) {
  if (n == null || !Number.isFinite(n)) return ''
  const r = Math.round(n * 10 ** digits) / 10 ** digits
  return String(r)
}

export function fmtW(kg: number | null | undefined, unit: Unit) {
  return kg == null ? '' : fmt(toDisplay(kg, unit), unit === 'lb' ? 1 : 2)
}

export function fmtThousands(n: number) {
  const r = Math.round(n)
  if (r >= 1_000_000) return `${fmt(r / 1_000_000, 1)}M`
  if (r >= 10_000) return `${fmt(r / 1000, 1)}k`
  return r.toLocaleString()
}

export function fmtClock(sec: number | null | undefined) {
  if (sec == null) return ''
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

export function fmtMinutes(ms: number) {
  const m = Math.max(1, Math.round(ms / 60000))
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
}

/** The weight jump that makes sense for this equipment, in display units. */
export function increment(equipment: Equipment, unit: Unit) {
  if (unit === 'kg') return equipment === 'dumbbell' || equipment === 'kettlebell' ? 2 : 2.5
  return 5
}

/** Round a display weight to something you can actually load. */
export function roundLoadable(v: number, equipment: Equipment, unit: Unit) {
  const step = equipment === 'barbell' ? (unit === 'lb' ? 5 : 2.5) : increment(equipment, unit)
  return Math.round(v / step) * step
}

export function e1rm(kg: number, reps: number) {
  if (!kg || !reps) return 0
  return reps === 1 ? kg : kg * (1 + reps / 30)
}

/** Plates per side for a target load. Greedy, which is exact for standard plate sets. */
export function platesFor(target: number, bar: number, plates: number[]) {
  let side = (target - bar) / 2
  const out: number[] = []
  if (side <= 0) return { perSide: out, remainder: Math.max(0, target < bar ? 0 : side * 2) }
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (side + 1e-9 >= p) {
      out.push(p)
      side -= p
    }
  }
  return { perSide: out, remainder: Math.round(side * 2 * 100) / 100 }
}

export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const isoOf = (ts: number) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Parse YYYY-MM-DD as a LOCAL date (Date() would read it as UTC). */
export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function fmtDate(ts: number, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(ts).toLocaleDateString(undefined, opts)
}

export function startOfWeek(ts = Date.now()) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // Monday
  return d.getTime()
}

export const uid = (prefix: string) =>
  `${prefix}-${(crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 20)}`

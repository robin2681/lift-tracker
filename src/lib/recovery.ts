import type { RecoveryDay, Workout } from './types'

/* ---------- recovery activities ---------- */

export interface Activity {
  id: string
  name: string
  minutes: number // a sensible default session
  /** 'timer' counts down, 'breath' opens guided breathing, 'mobility' links to a routine. */
  mode: 'timer' | 'breath' | 'mobility' | 'log'
  routine?: string
  dose: string // how long and how often
  tips: string[]
}

export const ACTIVITIES: Activity[] = [
  { id: 'sauna', name: 'Sauna', minutes: 15, mode: 'timer', dose: '15–20 min, 2–4 times a week', tips: ['Drink 500 ml of water before and after', 'Start with 5–10 minutes if you are new to it', 'Leave straight away if you feel dizzy or unwell', 'Fine any time, including right after lifting'] },
  { id: 'cold', name: 'Cold plunge', minutes: 3, mode: 'timer', dose: '2–5 min at 10–15 °C, about 11 min a week in total', tips: ['Breathe slowly through your nose; the first 30 seconds are the hardest', 'If muscle growth is your goal, wait about 6 hours after lifting: cold right after training can blunt gains', 'Great on rest days or before training for alertness', 'A cold shower counts too'] },
  { id: 'breath', name: 'Breathwork', minutes: 5, mode: 'breath', dose: '3–10 min, daily', tips: ['Good after training to switch into recovery mode', 'Box breathing calms you; the physiological sigh is fastest for stress', 'Sit or lie down somewhere comfortable'] },
  { id: 'nap', name: 'Nap', minutes: 20, mode: 'timer', dose: '20–30 min, or a full 90 min cycle', tips: ['Before about 3 pm so it doesn’t hurt your night sleep', 'Longer than 30 min (but short of 90) can leave you groggy', 'Dark, quiet and cool works best'] },
  { id: 'walk', name: 'Easy walk', minutes: 30, mode: 'timer', dose: '20–40 min at an easy pace, daily', tips: ['Easy enough to hold a full conversation', 'Gets blood moving and eases soreness better than total rest', 'A 10 min walk after meals helps too'] },
  { id: 'massage-gun', name: 'Massage gun', minutes: 10, mode: 'timer', dose: '1–2 min per muscle', tips: ['Keep it moving slowly over the muscle', 'Avoid bones, joints and the front of the neck', 'Light pressure; it shouldn’t hurt'] },
  { id: 'foam', name: 'Foam rolling', minutes: 9, mode: 'mobility', routine: 'r-recovery', dose: '30–90 s per area', tips: ['Roll slowly and pause on tight spots', 'Breathe out as you sink in', 'Before or after lifting, or on rest days'] },
  { id: 'stretch', name: 'Stretching', minutes: 10, mode: 'mobility', routine: 'r-cool-full', dose: '30–60 s holds, about 60 s per muscle', tips: ['After lifting or on rest days', 'Mild tension, never pain'] },
  { id: 'bath', name: 'Hot bath', minutes: 20, mode: 'timer', dose: '15–20 min at about 40 °C', tips: ['1–2 hours before bed can help you fall asleep', 'Add Epsom salts if you like, but the warmth does most of the work'] },
  { id: 'legs-up', name: 'Legs up the wall', minutes: 10, mode: 'timer', dose: '5–10 min', tips: ['Lie on your back with your legs resting up a wall', 'Relaxing after long days on your feet or leg day'] },
  { id: 'meditation', name: 'Meditation', minutes: 10, mode: 'timer', dose: '10 min, daily', tips: ['Sit comfortably and follow your breath', 'When your mind wanders, gently come back to the breath'] },
  { id: 'massage', name: 'Massage', minutes: 60, mode: 'log', dose: '30–60 min, every 1–4 weeks', tips: ['Tell your therapist which muscles you trained recently', 'Avoid deep work right before a heavy session'] },
]

export const ACTIVITY_BY_ID = new Map(ACTIVITIES.map((a) => [a.id, a]))

/* ---------- breathing ---------- */

export type BreathPhase = { label: string; sec: number; to: 'in' | 'out' | 'hold' }
export interface BreathPattern {
  id: string
  name: string
  blurb: string
  phases: BreathPhase[]
}

export const BREATHS: BreathPattern[] = [
  { id: 'box', name: 'Box breathing', blurb: '4 in · 4 hold · 4 out · 4 hold. Calm and focus.', phases: [{ label: 'Breathe in', sec: 4, to: 'in' }, { label: 'Hold', sec: 4, to: 'hold' }, { label: 'Breathe out', sec: 4, to: 'out' }, { label: 'Hold', sec: 4, to: 'hold' }] },
  { id: 'sigh', name: 'Physiological sigh', blurb: 'Two breaths in, one long breath out. Fastest way to calm down.', phases: [{ label: 'Breathe in', sec: 2, to: 'in' }, { label: 'Top it up', sec: 1, to: 'in' }, { label: 'Long breath out', sec: 6, to: 'out' }] },
  { id: '478', name: '4-7-8', blurb: '4 in · 7 hold · 8 out. Wind down before sleep.', phases: [{ label: 'Breathe in', sec: 4, to: 'in' }, { label: 'Hold', sec: 7, to: 'hold' }, { label: 'Breathe out', sec: 8, to: 'out' }] },
  { id: 'resonant', name: 'Slow breathing', blurb: '5 in · 5 out. Steady and relaxing after training.', phases: [{ label: 'Breathe in', sec: 5, to: 'in' }, { label: 'Breathe out', sec: 5, to: 'out' }] },
]

/* ---------- readiness ---------- */

const sleepScore = (h: number) => (h < 5 ? 0.2 : h < 6 ? 0.45 : h < 7 ? 0.7 : h <= 9 ? 1 : 0.85)

/** A 0–100 readiness score from the morning check-in, or null without one. */
/** WHOOP's own recovery % wins when it's there, since it is measured (HRV, resting heart rate, sleep). */
export function readiness(d: RecoveryDay | undefined): number | null {
  if (!d) return null
  if (d.whoop != null) return d.whoop
  return feelScore(d)
}

/** The score from how you say you feel. */
export function feelScore(d: RecoveryDay): number | null {
  if (d.sleepQuality == null && d.energy == null && d.soreness == null && d.stress == null) return null
  const parts: [number, number][] = []
  if (d.sleepHours != null) parts.push([sleepScore(d.sleepHours), 0.25])
  if (d.sleepQuality != null) parts.push([(d.sleepQuality - 1) / 4, 0.2])
  if (d.energy != null) parts.push([(d.energy - 1) / 4, 0.2])
  if (d.soreness != null) parts.push([(5 - d.soreness) / 4, 0.2])
  if (d.stress != null) parts.push([(5 - d.stress) / 4, 0.15])
  if (!parts.length) return null
  const w = parts.reduce((n, [, x]) => n + x, 0)
  return Math.round((parts.reduce((n, [v, x]) => n + v * x, 0) / w) * 100)
}

export function readinessAdvice(score: number, whoop = false): { label: string; advice: string; tone: 'good' | 'ok' | 'low' } {
  // WHOOP's zones: green 67–100, yellow 34–66, red 0–33.
  if (whoop) {
    if (score >= 67) return { label: 'Green: ready to push', advice: 'Your body is well recovered. Good day for heavy sets or a PR attempt.', tone: 'good' }
    if (score >= 34) return { label: 'Yellow: train as planned', advice: 'Keep normal volume and stop sets 1–2 reps short of failure.', tone: 'ok' }
    return { label: 'Red: take it easy', advice: 'Go light, do mobility or a walk, or take a rest day. Prioritise sleep tonight.', tone: 'low' }
  }
  if (score >= 75) return { label: 'Ready to push', advice: 'Good day for heavy sets or a PR attempt.', tone: 'good' }
  if (score >= 50) return { label: 'Train as planned', advice: 'Stop sets 1–2 reps short of failure and keep the volume normal.', tone: 'ok' }
  return { label: 'Take it easy', advice: 'Go lighter, do mobility or a walk, or take a rest day. Sleep is the best recovery.', tone: 'low' }
}

/* ---------- muscle recovery ---------- */

export const TRACKED = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Glutes', 'Core'] as const

/** Muscles that also work hard in another group’s exercises. */
const SPILL: Record<string, Record<string, number>> = {
  Chest: { Triceps: 0.5, Shoulders: 0.5 },
  Back: { Biceps: 0.5, Shoulders: 0.25 },
  Shoulders: { Triceps: 0.3 },
  Legs: { Glutes: 0.5, Core: 0.2 },
  Glutes: { Legs: 0.5 },
}

export interface MuscleState {
  muscle: string
  pct: number // 0–1 recovered
  hoursLeft: number
  lastAt: number | null
}

/**
 * Estimates how recovered each muscle is from the sets logged in the last four days.
 * A muscle needs about 30 hours after a couple of sets and up to 72 hours after a big session.
 */
export function muscleRecovery(workouts: Workout[], muscleOf: (id: string) => string, now = Date.now()): MuscleState[] {
  const out = new Map<string, MuscleState>(TRACKED.map((m) => [m, { muscle: m, pct: 1, hoursLeft: 0, lastAt: null }]))
  for (const w of workouts) {
    const end = w.endedAt || w.startedAt
    if (now - end > 4 * 864e5) break // newest first
    const load = new Map<string, number>()
    for (const e of w.exercises) {
      const sets = e.sets.filter((s) => s.done && s.type !== 'warmup').length
      if (!sets) continue
      const m = muscleOf(e.exerciseId)
      load.set(m, (load.get(m) ?? 0) + sets)
      for (const [o, f] of Object.entries(SPILL[m] ?? {})) load.set(o, (load.get(o) ?? 0) + sets * f)
    }
    const hours = (now - end) / 3600_000
    for (const [m, sets] of load) {
      const st = out.get(m)
      if (!st || sets < 1) continue
      const need = Math.min(72, 24 + 6 * sets)
      const pct = Math.min(1, hours / need)
      if (pct < st.pct) Object.assign(st, { pct, hoursLeft: Math.max(0, need - hours) })
      st.lastAt = Math.max(st.lastAt ?? 0, end)
    }
  }
  return [...out.values()]
}

export const recoveryTone = (pct: number) => (pct >= 0.85 ? 'good' : pct >= 0.5 ? 'ok' : 'low')

export const BASICS: [string, string][] = [
  ['Sleep', '7–9 hours a night is the biggest recovery tool there is.'],
  ['Protein', 'About 1.6–2.2 g per kg of body weight a day (0.7–1 g per lb).'],
  ['Water', 'Drink enough that your urine is pale; more on hot or sweaty days.'],
  ['Rest days', '1–2 a week, and an easier deload week every 4–8 weeks.'],
]

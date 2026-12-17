import { useSyncExternalStore } from 'react'
import { getState } from './store'

/** One rest timer for the whole app. It survives screen changes and reloads. */
interface Rest {
  endsAt: number
  total: number
  label: string
}

const KEY = 'lifts.rest'
let rest: Rest | null = load()
const subs = new Set<() => void>()
let tick: ReturnType<typeof setInterval> | null = null

function load(): Rest | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Rest | null
    return r && r.endsAt > Date.now() ? r : null
  } catch {
    return null
  }
}
function save() {
  try {
    if (rest) localStorage.setItem(KEY, JSON.stringify(rest))
    else localStorage.removeItem(KEY)
  } catch { /* storage unavailable */ }
}
function emit() {
  save()
  for (const s of subs) s()
  if (rest && !tick) tick = setInterval(check, 250)
  if (!rest && tick) {
    clearInterval(tick)
    tick = null
  }
}
function check() {
  if (rest && Date.now() >= rest.endsAt) {
    rest = null
    alertDone()
    emit()
  } else for (const s of subs) s()
}

export function startRest(seconds: number, label = '') {
  if (seconds <= 0) return
  unlockAudio()
  rest = { endsAt: Date.now() + seconds * 1000, total: seconds, label }
  emit()
}
export function adjustRest(delta: number) {
  if (!rest) return
  rest = { ...rest, endsAt: rest.endsAt + delta * 1000, total: Math.max(1, rest.total + delta) }
  if (rest.endsAt <= Date.now()) rest = null
  emit()
}
export function stopRest() {
  rest = null
  emit()
}
if (rest) emit()

export function useRest() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l)
      return () => subs.delete(l)
    },
    () => rest,
  )
}

/* ---------- alert: beep + buzz ---------- */

let ctx: AudioContext | null = null
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
  } catch { /* no audio */ }
}
function alertDone() {
  const s = getState().settings
  if (s.vibrate) navigator.vibrate?.([180, 90, 180])
  if (s.sound) tones([880, 880, 1320])
}

function tones(freqs: number[], gap = 0.18) {
  if (!ctx) return
  try {
    const t = ctx.currentTime
    for (const [i, f] of freqs.entries()) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = f
      o.type = 'sine'
      g.gain.setValueAtTime(0.0001, t + i * gap)
      g.gain.exponentialRampToValueAtTime(0.35, t + i * gap + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * gap + 0.16)
      o.connect(g).connect(ctx.destination)
      o.start(t + i * gap)
      o.stop(t + i * gap + 0.17)
    }
  } catch { /* ignore */ }
}

/** Short cues for guided mobility: a tick, a start tone, a switch-sides tone and a finish chime. */
export function cue(kind: 'tick' | 'go' | 'switch' | 'done') {
  const s = getState().settings
  if (s.vibrate && kind !== 'tick') navigator.vibrate?.(kind === 'done' ? [180, 90, 180] : 120)
  if (!s.sound) return
  if (kind === 'tick') tones([660])
  else if (kind === 'go') tones([990])
  else if (kind === 'switch') tones([880, 1100])
  else tones([880, 1100, 1320])
}

/* ---------- keep the screen on during a workout ---------- */

let lock: { release(): Promise<void> } | null = null
export async function keepAwake(on: boolean) {
  try {
    if (on && !lock) {
      lock = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null
    } else if (!on && lock) {
      await lock.release()
      lock = null
    }
  } catch {
    lock = null
  }
}

import { useEffect, useRef, useState } from 'react'
import { Check, Pause, Play, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Ring, Shell } from '@/components/MobilityPlayer'
import { logRecovery } from '@/lib/actions'
import { stopRoutine } from '@/lib/player'
import { ACTIVITY_BY_ID, BREATHS } from '@/lib/recovery'
import { getState } from '@/lib/store'
import { cue, keepAwake } from '@/lib/timer'
import { fmtClock, todayISO } from '@/lib/units'
import { cn } from '@/lib/utils'

function useAwake() {
  useEffect(() => {
    if (getState().settings.keepAwake) keepAwake(true)
    return () => { if (!getState().active) keepAwake(false) }
  }, [])
}

function Done({ title, body }: { title: string; body: string }) {
  return (
    <Shell>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <span className="grid size-24 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-12" strokeWidth={3} /></span>
        <h2 className="font-display text-4xl font-extrabold">{title}</h2>
        <p className="text-muted-foreground">{body}</p>
      </div>
      <Button size="lg" className="h-14 w-full text-lg" onClick={stopRoutine}>Done</Button>
    </Shell>
  )
}

/* ---------- countdown for sauna, cold plunge, naps… ---------- */

export function RecoveryTimer({ activity, minutes }: { activity: string; minutes: number }) {
  const a = ACTIVITY_BY_ID.get(activity)!
  useAwake()
  const [total, setTotal] = useState(minutes * 60)
  const [endsAt, setEndsAt] = useState(Date.now() + minutes * 60_000)
  const [left, setLeft] = useState<number | null>(null) // ms while paused
  const [now, setNow] = useState(Date.now())
  const [done, setDone] = useState<number | null>(null) // minutes logged
  const ms = left ?? Math.max(0, endsAt - now)
  const tick = useRef(-1)

  useEffect(() => {
    if (left !== null || done !== null) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [left, done])

  function finish(mins: number) {
    if (mins >= 1) logRecovery(todayISO(), a.id, mins)
    setDone(mins)
  }

  useEffect(() => {
    if (left !== null || done !== null) return
    const s = Math.ceil(ms / 1000)
    if (ms <= 0) {
      cue('done')
      finish(total / 60)
    } else if (s <= 3 && s !== tick.current) {
      tick.current = s
      cue('tick')
    }
  })

  const spent = (total * 1000 - ms) / 60000

  if (done !== null)
    return <Done title={done >= 1 ? 'Logged' : 'Stopped'} body={done >= 1 ? `${a.name} · ${Math.round(done)} min added to today’s recovery` : 'Less than a minute, so nothing was logged.'} />

  return (
    <Shell>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Close timer" onClick={stopRoutine}><X className="size-6" /></Button>
        <div className="flex-1 text-center text-sm font-semibold">{a.name}</div>
        <span className="size-11" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 text-center">
        <p className="text-sm text-muted-foreground">{a.dose}</p>
        <Ring frac={total ? ms / (total * 1000) : 0} active>
          <span className="font-display text-5xl font-extrabold tabular-nums">{fmtClock(Math.ceil(ms / 1000))}</span>
          {left !== null && <span className="text-sm font-semibold text-muted-foreground">Paused</span>}
        </Ring>
        <p className="max-w-xs text-sm text-muted-foreground">{a.tips[0]}</p>
        <div className="flex gap-2">
          {[-1, 1, 5].map((d) => (
            <Button
              key={d}
              variant="secondary"
              size="sm"
              onClick={() => {
                const delta = Math.max(-ms + 1000, d * 60_000)
                setTotal((t) => Math.max(60, t + delta / 1000))
                if (left !== null) setLeft(left + delta)
                else setEndsAt(endsAt + delta)
              }}
            >
              {d > 0 ? '+' : '−'}{Math.abs(d)} min
            </Button>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-center gap-5">
        <Button className="size-[72px] rounded-full" aria-label={left !== null ? 'Resume' : 'Pause'} onClick={() => (left !== null ? (setEndsAt(Date.now() + left), setLeft(null)) : setLeft(ms))}>
          {left !== null ? <Play className="ml-1 size-9 fill-current" /> : <Pause className="size-9 fill-current" />}
        </Button>
      </div>
      <Button variant="secondary" size="lg" className="w-full shrink-0" onClick={() => finish(spent)}>
        Finish early & log {Math.max(0, Math.round(spent))} min
      </Button>
    </Shell>
  )
}

/* ---------- guided breathing ---------- */

export function BreathSession({ pattern, minutes }: { pattern: string; minutes: number }) {
  const p = BREATHS.find((b) => b.id === pattern) ?? BREATHS[0]
  useAwake()
  const cycle = p.phases.reduce((n, x) => n + x.sec, 0)
  const cycles = Math.max(1, Math.round((minutes * 60) / cycle))
  const [start] = useState(Date.now())
  const [now, setNow] = useState(Date.now())
  const [done, setDone] = useState(false)
  const lastPhase = useRef(-1)

  const elapsed = (now - start) / 1000
  const c = Math.floor(elapsed / cycle)
  let t = elapsed - c * cycle
  let idx = 0
  while (idx < p.phases.length - 1 && t >= p.phases[idx].sec) t -= p.phases[idx++].sec
  const phase = p.phases[idx]
  const phaseLeft = Math.ceil(phase.sec - t)
  // The circle is big after breathing in, small after breathing out.
  const before = p.phases.slice(0, idx).reduce<'in' | 'out'>((s, x) => (x.to === 'hold' ? s : x.to), p.phases.at(-1)!.to === 'in' ? 'in' : 'out')
  const big = phase.to === 'in' || (phase.to === 'hold' && before === 'in')

  useEffect(() => {
    if (done) return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [done])

  useEffect(() => {
    if (done) return
    if (c >= cycles) {
      cue('done')
      logRecovery(todayISO(), 'breath', minutes)
      setDone(true)
      return
    }
    const key = c * 10 + idx
    if (key !== lastPhase.current) {
      lastPhase.current = key
      if (getState().settings.vibrate) navigator.vibrate?.(40)
    }
  })

  if (done) return <Done title="Nicely done" body={`${p.name} · ${minutes} min added to today’s recovery`} />

  return (
    <Shell>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="End breathing"
          onClick={() => {
            if (elapsed >= 60) logRecovery(todayISO(), 'breath', elapsed / 60)
            stopRoutine()
          }}
        >
          <X className="size-6" />
        </Button>
        <div className="flex-1 text-center">
          <div className="text-sm font-semibold">{p.name}</div>
          <div className="text-xs text-muted-foreground">Breath {Math.min(c + 1, cycles)} of {cycles}</div>
        </div>
        <span className="size-11" />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-10">
        <div className="relative grid size-72 place-items-center">
          <span
            className={cn('absolute inset-0 rounded-full bg-primary/25 ease-in-out', big ? 'scale-100' : 'scale-[0.45]')}
            style={{ transitionProperty: 'transform', transitionDuration: `${phase.to === 'hold' ? 0 : phase.sec}s` }}
          />
          <span
            className={cn('absolute inset-8 rounded-full bg-primary/60 ease-in-out', big ? 'scale-100' : 'scale-[0.4]')}
            style={{ transitionProperty: 'transform', transitionDuration: `${phase.to === 'hold' ? 0 : phase.sec}s` }}
          />
          <span className="relative font-display text-5xl font-extrabold tabular-nums">{phaseLeft}</span>
        </div>
        <p className="font-display text-3xl font-extrabold" aria-live="polite">{phase.label}</p>
      </div>
      <p className="shrink-0 text-center text-sm text-muted-foreground">{fmtClock(Math.max(0, cycles * cycle - elapsed))} left · in through the nose, out through the mouth</p>
    </Shell>
  )
}

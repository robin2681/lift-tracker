import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, PlayCircle, Pause, Play, Share2, SkipBack, SkipForward, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { logMobility } from '@/lib/actions'
import { KIND_LABEL, READY_SEC, ROUTINE_BY_ID, stepsOf, type Step } from '@/lib/mobility'
import { stopRoutine } from '@/lib/player'
import { openSheet } from '@/lib/sheets'
import { getState } from '@/lib/store'
import { cue, keepAwake } from '@/lib/timer'
import { fmtClock } from '@/lib/units'
import { cn } from '@/lib/utils'

type Phase = 'ready' | 'side1' | 'switch' | 'side2' | 'done'
const SWITCH_SEC = 4

interface Clock {
  i: number
  phase: Phase
  endsAt: number // when running
  left: number | null // ms left while paused
  total: number // seconds in this phase
}

const phaseLength = (phase: Phase, step: Step) => (phase === 'ready' ? READY_SEC : phase === 'switch' ? SWITCH_SEC : step.sec)

export function MobilityPlayer({ routineId }: { routineId: string }) {
  const routine = ROUTINE_BY_ID.get(routineId)!
  const steps = useMemo(() => stepsOf(routine), [routine])
  const startedAt = useRef(Date.now())
  const completed = useRef(new Set<number>())
  const [clock, setClock] = useState<Clock>(() => ({ i: 0, phase: 'ready', endsAt: Date.now() + READY_SEC * 1000, left: null, total: READY_SEC }))
  const [now, setNow] = useState(Date.now())
  const lastTick = useRef(-1)
  const saved = useRef(false)

  const step = steps[clock.i]
  const msLeft = clock.left ?? Math.max(0, clock.endsAt - now)
  const secLeft = Math.ceil(msLeft / 1000)
  const paused = clock.left !== null

  useEffect(() => {
    if (getState().settings.keepAwake) keepAwake(true)
    return () => { if (!getState().active) keepAwake(false) }
  }, [])

  function go(i: number, phase: Phase) {
    if (i >= steps.length) return finish()
    const total = phaseLength(phase, steps[i])
    if (phase === 'side1' || phase === 'side2') cue('go')
    if (phase === 'switch') cue('switch')
    lastTick.current = -1
    setClock({ i, phase, endsAt: Date.now() + total * 1000, left: null, total })
  }

  function advance() {
    const { i, phase } = clock
    if (phase === 'ready') return go(i, 'side1')
    if (phase === 'side1' || phase === 'side2') {
      if (phase === 'side1' && step.sides) return go(i, 'switch')
      completed.current.add(i)
      return go(i + 1, 'ready')
    }
    if (phase === 'switch') return go(i, 'side2')
  }

  function finish() {
    cue('done')
    setClock((c) => ({ ...c, phase: 'done', left: 0 }))
    if (!saved.current) {
      saved.current = true
      logMobility(routine.id, routine.name, startedAt.current, (Date.now() - startedAt.current) / 1000, completed.current.size)
    }
  }

  useEffect(() => {
    if (paused || clock.phase === 'done') return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [paused, clock.phase])

  useEffect(() => {
    if (paused || clock.phase === 'done') return
    if (msLeft <= 0) advance()
    else if (secLeft <= 3 && secLeft !== lastTick.current && clock.phase !== 'switch') {
      lastTick.current = secLeft
      cue('tick')
    }
  })

  const togglePause = () =>
    setClock((c) => (c.left !== null ? { ...c, left: null, endsAt: Date.now() + c.left } : { ...c, left: Math.max(0, c.endsAt - Date.now()) }))
  const pause = () => setClock((c) => (c.left !== null ? c : { ...c, left: Math.max(0, c.endsAt - Date.now()) }))
  const addTime = (sec: number) =>
    setClock((c) => (c.left !== null ? { ...c, left: c.left + sec * 1000, total: c.total + sec } : { ...c, endsAt: c.endsAt + sec * 1000, total: c.total + sec }))
  const skip = () => {
    if (clock.phase === 'side1' || clock.phase === 'side2') completed.current.add(clock.i)
    go(clock.i + 1, 'ready')
  }
  const back = () => go(Math.max(0, clock.phase === 'ready' || clock.phase === 'side1' ? clock.i - 1 : clock.i), 'ready')

  function close() {
    // Save a partial session when at least one move was done.
    if (!saved.current && completed.current.size > 0) {
      saved.current = true
      logMobility(routine.id, routine.name, startedAt.current, (Date.now() - startedAt.current) / 1000, completed.current.size)
    }
    stopRoutine()
  }

  if (clock.phase === 'done') {
    const mins = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000))
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <span className="grid size-24 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-12" strokeWidth={3} /></span>
          <h2 className="font-display text-4xl font-extrabold">Nice work</h2>
          <p className="text-muted-foreground">{routine.name} · {mins} min · {completed.current.size} of {steps.length} moves</p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" className="h-14 text-lg" onClick={() => openSheet({ kind: 'share', target: { type: 'mobility', routineId: routine.id, mins, moves: completed.current.size } })}>
            <Share2 className="size-5" /> Share
          </Button>
          <Button size="lg" className="h-14 text-lg" onClick={stopRoutine}>Done</Button>
        </div>
      </Shell>
    )
  }

  const next = steps[clock.i + 1]
  const working = clock.phase === 'side1' || clock.phase === 'side2'
  const frac = clock.total ? msLeft / (clock.total * 1000) : 0
  const label =
    clock.phase === 'ready' ? 'Get ready' : clock.phase === 'switch' ? 'Switch sides' : step.sides ? (clock.phase === 'side1' ? 'First side' : 'Second side') : KIND_LABEL[step.move.kind]

  return (
    <Shell>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="End routine" onClick={close}><X className="size-6" /></Button>
        <div className="min-w-0 flex-1 text-center">
          <div className="truncate text-sm font-semibold">{routine.name}</div>
          <div className="text-xs text-muted-foreground">Move {clock.i + 1} of {steps.length}</div>
        </div>
        <span className="size-11" />
      </div>
      <div className="flex gap-1" aria-hidden>
        {steps.map((_, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < clock.i ? 'bg-primary' : i === clock.i ? 'bg-primary/60' : 'bg-secondary')} />
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto py-2 text-center [@media(min-height:760px)]:gap-5">
        <div>
          <p className={cn('text-sm font-bold uppercase tracking-wider', working ? 'text-primary' : 'text-muted-foreground')}>{label}</p>
          <h2 className="mt-1 font-display text-3xl font-extrabold leading-tight">{step.move.name}</h2>
          <p className="text-sm text-muted-foreground">{step.move.area} · {step.sec} s{step.sides ? ' each side' : ''}</p>
        </div>
        <Ring frac={frac} active={working}>
          <span className="font-display text-5xl font-extrabold tabular-nums [@media(min-height:720px)]:text-6xl" aria-live="off">{fmtClock(secLeft)}</span>
          {paused && <span className="text-sm font-semibold text-muted-foreground">Paused</span>}
        </Ring>
        <ul className="w-full max-w-sm space-y-1 text-left text-sm leading-snug text-muted-foreground">
          {step.move.cues.slice(0, 2).map((c, i) => <li key={i} className="flex gap-2"><span className="text-primary">•</span>{c}</li>)}
        </ul>
        <Button variant="secondary" size="sm" onClick={() => { pause(); openSheet({ kind: 'move', id: step.move.id }) }}>
          <PlayCircle className="size-4" /> How to & video
        </Button>
      </div>

      <div className="shrink-0 space-y-3">
        <div className="flex items-center justify-center gap-5">
          <Button variant="secondary" size="icon" className="size-12 rounded-full" aria-label="Previous move" onClick={back}><SkipBack className="size-6" /></Button>
          <Button className="size-[72px] rounded-full" aria-label={paused ? 'Resume' : 'Pause'} onClick={togglePause}>
            {paused ? <Play className="ml-1 size-9 fill-current" /> : <Pause className="size-9 fill-current" />}
          </Button>
          <Button variant="secondary" size="icon" className="size-12 rounded-full" aria-label="Next move" onClick={skip}><SkipForward className="size-6" /></Button>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-card py-1 pl-4 pr-1 text-sm">
          <span className="min-w-0 truncate text-muted-foreground">{next ? <>Next: <span className="text-foreground">{next.move.name}</span></> : 'Last move'}</span>
          <Button variant="ghost" size="sm" onClick={() => addTime(15)}>+15 s</Button>
        </div>
      </div>
    </Shell>
  )
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 bg-background" role="dialog" aria-label="Guided mobility">
      <div className="mx-auto flex h-full max-w-xl flex-col gap-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))]">{children}</div>
    </div>
  )
}

export function Ring({ frac, active, children }: { frac: number; active: boolean; children: React.ReactNode }) {
  const r = 88
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid size-40 shrink-0 place-items-center [@media(min-height:720px)]:size-48 [@media(min-height:820px)]:size-56">
      <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90">
        <circle cx="100" cy="100" r={r} fill="none" strokeWidth="10" className="stroke-secondary" />
        <circle cx="100" cy="100" r={r} fill="none" strokeWidth="10" strokeLinecap="round" className={active ? 'stroke-primary' : 'stroke-muted-foreground'} strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: 'stroke-dashoffset 200ms linear' }} />
      </svg>
      <div className="relative flex flex-col items-center">{children}</div>
    </div>
  )
}

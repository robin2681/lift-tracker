import { useMemo, useState } from 'react'
import { ChevronRight, ClipboardCheck, Clock, Flame, Info, Play, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/switch'
import { deleteMobility, updateSettings } from '@/lib/actions'
import {
  CHECK, GROUPS, HOLD_GUIDE, KIND_LABEL, MOVES, ROUTINE_BY_ID, ROUTINES, recommend, routineForMuscles, routineMinutes, stepsOf,
  type MobilityRoutine, type MoveKind,
} from '@/lib/mobility'
import { playRoutine } from '@/lib/player'
import { closeSheet, openSheet } from '@/lib/sheets'
import { exerciseInfo, getState, useApp, type AppState } from '@/lib/store'
import { fmtDate, isoOf, startOfWeek, todayISO } from '@/lib/units'
import { cn } from '@/lib/utils'

/* ---------- what to do now ---------- */

export interface Suggestion {
  routine: MobilityRoutine
  why: string
}

export function suggestMobility(st: AppState, now = Date.now()): Suggestion {
  const musclesOf = (ids: string[]) => ids.map((id) => exerciseInfo(id).muscle)
  if (st.active) {
    const ids = st.active.exercises.map((e) => e.exerciseId)
    return { routine: routineForMuscles(musclesOf(ids), 'warmup'), why: `Warm up for ${st.active.name}` }
  }
  const last = st.workouts[0]
  const lastMob = st.mobility[0]
  if (last && now - last.endedAt < 3 * 3600_000 && !(lastMob && lastMob.startedAt > last.endedAt)) {
    return { routine: routineForMuscles(musclesOf(last.exercises.map((e) => e.exerciseId)), 'cooldown'), why: `Cool down after ${last.name}` }
  }
  const check = st.settings.mobilityCheck
  const recs = check ? recommend(check.scores) : []
  const doneToday = new Set(st.mobility.filter((m) => isoOf(m.startedAt) === todayISO()).map((m) => m.routineId))
  const pick = recs.find((r) => !doneToday.has(r.id))
  if (pick) return { routine: pick, why: 'Your focus from the mobility check' }
  const hour = new Date(now).getHours()
  if (hour >= 20 || hour < 4) return { routine: ROUTINE_BY_ID.get('r-bedtime')!, why: 'Gentle stretching before bed' }
  return { routine: ROUTINE_BY_ID.get('r-daily')!, why: 'Your daily routine' }
}

function dayStreak(days: Set<string>) {
  let n = 0
  const d = new Date()
  if (!days.has(isoOf(d.getTime()))) d.setDate(d.getDate() - 1) // today still counts if not done yet
  while (days.has(isoOf(d.getTime()))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

/* ---------- screen ---------- */

export default function MobilityScreen() {
  const st = useApp()
  const { mobility, settings } = st
  const sug = suggestMobility(st)
  const days = useMemo(() => new Set(mobility.map((m) => isoOf(m.startedAt))), [mobility])
  const streak = dayStreak(days)
  const week = startOfWeek()
  const thisWeek = mobility.filter((m) => m.startedAt >= week)
  const minutes = Math.round(thisWeek.reduce((n, m) => n + m.seconds, 0) / 60)
  const check = settings.mobilityCheck
  const [kind, setKind] = useState<'all' | MoveKind>('all')

  return (
    <div className="space-y-7">
      <header className="flex items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">Stretch, move, recover</p>
          <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">Mobility</h1>
        </div>
        {streak > 0 && (
          <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-card px-3 py-2 text-sm font-semibold" title="Days in a row with mobility">
            <Flame className="size-4 text-primary" /> {streak} day{streak > 1 ? 's' : ''}
          </div>
        )}
      </header>

      <SuggestionCard s={sug} big />

      <section className="grid grid-cols-3 gap-2 text-center">
        {[
          ['This week', `${minutes} min`],
          ['Sessions', String(thisWeek.length)],
          ['Streak', `${streak} d`],
        ].map(([l, v]) => (
          <div key={l} className="rounded-2xl bg-card p-3">
            <div className="font-display text-2xl font-extrabold">{v}</div>
            <div className="text-xs text-muted-foreground">{l}</div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl bg-card p-4">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold"><Clock className="size-5 text-primary" /> How long to hold</h2>
        <dl className="space-y-3">
          {HOLD_GUIDE.map((g) => (
            <div key={g.kind}>
              <dt className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{KIND_LABEL[g.kind] === 'Hold' ? 'Static stretch' : KIND_LABEL[g.kind]}</span>
                <span className="shrink-0 font-semibold tabular-nums text-primary">{g.time}</span>
              </dt>
              <dd className="text-sm text-muted-foreground">{g.when}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 flex gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          Aim for 2–3 days a week at least; 10 minutes a day is better. Stretch to mild tension, never pain.
        </p>
      </section>

      <section className="rounded-2xl bg-card p-4">
        <div className="flex items-start gap-3">
          <ClipboardCheck className="mt-0.5 size-6 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold">Mobility check</h2>
            {check ? (
              <>
                <p className="text-sm text-muted-foreground">Checked {fmtDate(check.at, { month: 'short', day: 'numeric' })}. Redo it every month to see progress.</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {CHECK.map((t) => (
                    <span key={t.id} className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', ['bg-secondary text-muted-foreground', 'bg-amber-500/15 text-amber-300', 'bg-primary/15 text-primary'][check.scores[t.id] ?? 0])}>
                      {t.area}: {['Good', 'Limited', 'Tight'][check.scores[t.id] ?? 0]}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Five quick tests, about 3 minutes. Find your tight spots and get routines picked for you.</p>
            )}
          </div>
        </div>
        <Button variant={check ? 'secondary' : 'default'} className="mt-3 w-full" onClick={() => openSheet({ kind: 'mcheck' })}>
          {check ? 'Redo the check' : 'Start the check'}
        </Button>
      </section>

      {GROUPS.map((g) => (
        <section key={g.id}>
          <h2 className="mb-2 font-display text-lg font-bold">{g.label}</h2>
          <div className="overflow-hidden rounded-2xl bg-card">
            {ROUTINES.filter((r) => r.group === g.id).map((r, i) => <RoutineRow key={r.id} r={r} first={i === 0} />)}
          </div>
        </section>
      ))}

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">All moves</h2>
        <Segmented
          label="Move type"
          value={kind}
          onChange={setKind}
          options={[{ value: 'all', label: 'All' }, { value: 'dynamic', label: 'Dynamic' }, { value: 'static', label: 'Holds' }, { value: 'foam', label: 'Foam' }]}
        />
        <div className="mt-2 overflow-hidden rounded-2xl bg-card">
          {MOVES.filter((m) => kind === 'all' || m.kind === kind || (kind === 'dynamic' && m.kind === 'activation')).map((m, i) => (
            <button
              key={m.id}
              onClick={() => openSheet({ kind: 'move', id: m.id })}
              className={cn('flex w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-secondary/60 focus-visible:bg-secondary', i > 0 && 'border-t border-border')}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{m.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{m.area} · {KIND_LABEL[m.kind]}</span>
              </span>
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{m.sec} s{m.sides ? ' / side' : ''}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      </section>

      {mobility.length > 0 && (
        <section>
          <h2 className="mb-2 font-display text-lg font-bold">Recent</h2>
          <div className="overflow-hidden rounded-2xl bg-card">
            {mobility.slice(0, 8).map((m, i) => (
              <div key={m.id} className={cn('flex items-center gap-3 py-2 pl-4 pr-1', i > 0 && 'border-t border-border')}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{m.name}</span>
                  <span className="block text-sm text-muted-foreground">{fmtDate(m.startedAt)} · {Math.max(1, Math.round(m.seconds / 60))} min · {m.moves} moves</span>
                </span>
                <Button variant="ghost" size="icon" aria-label={`Delete ${m.name} session`} className="text-muted-foreground" onClick={() => deleteMobility(m.id)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function SuggestionCard({ s, big }: { s: Suggestion; big?: boolean }) {
  const n = stepsOf(s.routine).length
  return (
    <div className={cn('flex items-center gap-3 rounded-3xl', big ? 'bg-primary p-5 text-primary-foreground shadow-[0_16px_44px_-14px] shadow-primary/70' : 'bg-card p-4')}>
      <button onClick={() => openSheet({ kind: 'mroutine', id: s.routine.id })} className="min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className={cn('block text-sm font-medium', big ? 'opacity-85' : 'text-muted-foreground')}>{s.why}</span>
        <span className={cn('block truncate font-display font-extrabold', big ? 'text-3xl' : 'text-xl')}>{s.routine.name}</span>
        <span className={cn('block text-sm', big ? 'opacity-85' : 'text-muted-foreground')}>{routineMinutes(s.routine)} min · {n} moves · guided</span>
      </button>
      <button
        onClick={() => playRoutine(s.routine.id)}
        aria-label={`Start ${s.routine.name}`}
        className={cn('grid shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95', big ? 'size-16 bg-white/20' : 'size-12 bg-primary text-primary-foreground')}
      >
        <Play className={cn('ml-0.5 fill-current', big ? 'size-8' : 'size-6')} />
      </button>
    </div>
  )
}

function RoutineRow({ r, first }: { r: MobilityRoutine; first: boolean }) {
  return (
    <div className={cn('flex items-center gap-2 py-2 pl-4 pr-2', !first && 'border-t border-border')}>
      <button onClick={() => openSheet({ kind: 'mroutine', id: r.id })} className="min-w-0 flex-1 rounded-md py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="block truncate font-semibold">{r.name}</span>
        <span className="block truncate text-sm text-muted-foreground">{routineMinutes(r)} min · {r.blurb}</span>
      </button>
      <Button size="icon" variant="secondary" className="rounded-full text-primary" aria-label={`Start ${r.name}`} onClick={() => playRoutine(r.id)}>
        <Play className="ml-0.5 size-5 fill-current" />
      </Button>
    </div>
  )
}

/* ---------- routine preview ---------- */

export function MobilityRoutineSheet({ id }: { id: string }) {
  const r = ROUTINE_BY_ID.get(id)
  if (!r) return null
  const steps = stepsOf(r)
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle className="text-2xl">{r.name}</DialogTitle>
        <DialogDescription>{routineMinutes(r)} min · {steps.length} moves · {r.blurb}</DialogDescription>
      </DialogHeader>
      <Button size="lg" className="h-14 text-lg" onClick={() => playRoutine(r.id)}>
        <Play className="size-5 fill-current" /> Start guided routine
      </Button>
      <ol className="overflow-hidden rounded-2xl bg-secondary/60">
        {steps.map((s, i) => (
          <li key={i} className={cn(i > 0 && 'border-t border-border')}>
            <button onClick={() => openSheet({ kind: 'move', id: s.move.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-secondary focus-visible:bg-secondary">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-background text-xs font-bold tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{s.move.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{s.move.area} · {KIND_LABEL[s.move.kind]}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{s.sec} s{s.sides ? ' × 2' : ''}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">Tap any move to see how to do it and watch a video. The player counts down each move, tells you when to switch sides and beeps between moves.</p>
    </div>
  )
}

/* ---------- self-check ---------- */

export function MobilityCheckSheet() {
  const [i, setI] = useState(0)
  const [scores, setScores] = useState<Record<string, number>>({})
  const done = i >= CHECK.length

  function answer(v: number) {
    const next = { ...scores, [CHECK[i].id]: v }
    setScores(next)
    if (i + 1 >= CHECK.length) updateSettings({ mobilityCheck: { at: Date.now(), scores: next } })
    setI(i + 1)
  }

  if (done) {
    const recs = recommend(scores)
    return (
      <div className="flex flex-col gap-5">
        <DialogHeader>
          <DialogTitle className="text-2xl">Your results</DialogTitle>
          <DialogDescription>{recs.length ? 'Do these 2–4 times a week. Redo the check in a month.' : 'Your mobility looks good. Keep it up with the daily routine.'}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          {CHECK.map((t) => (
            <span key={t.id} className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', ['bg-secondary text-muted-foreground', 'bg-amber-500/15 text-amber-300', 'bg-primary/15 text-primary'][scores[t.id] ?? 0])}>
              {t.area}: {['Good', 'Limited', 'Tight'][scores[t.id] ?? 0]}
            </span>
          ))}
        </div>
        <div className="space-y-2">
          {(recs.length ? recs : [ROUTINE_BY_ID.get('r-daily')!]).map((r) => (
            <SuggestionCard key={r.id} s={{ routine: r, why: r.helps?.length ? `For ${CHECK.find((t) => t.id === r.helps![0])?.area.toLowerCase()}` : 'Every day' }} />
          ))}
        </div>
        <Button variant="secondary" onClick={closeSheet}>Close</Button>
      </div>
    )
  }

  const t = CHECK[i]
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <p className="text-sm font-semibold text-primary">Test {i + 1} of {CHECK.length} · {t.area}</p>
        <DialogTitle className="text-2xl">{t.name}</DialogTitle>
        <DialogDescription className="text-base text-foreground/90">{t.how}</DialogDescription>
      </DialogHeader>
      <div className="flex gap-1" aria-hidden>
        {CHECK.map((_, j) => <span key={j} className={cn('h-1.5 flex-1 rounded-full', j <= i ? 'bg-primary' : 'bg-secondary')} />)}
      </div>
      <p className="text-sm text-muted-foreground">Warm up for a minute first. Go slowly and stop before pain. What happened?</p>
      <div className="space-y-2">
        {t.options.map((o, v) => (
          <button
            key={v}
            onClick={() => answer(v)}
            className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-secondary px-4 py-3 text-left font-medium outline-none hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]"
          >
            <span className={cn('size-3 shrink-0 rounded-full', ['bg-emerald-400', 'bg-amber-400', 'bg-primary'][v])} />
            {o}
          </button>
        ))}
      </div>
      {i > 0 && <Button variant="ghost" onClick={() => setI(i - 1)}>Back</Button>}
    </div>
  )
}

export const currentSuggestion = () => suggestMobility(getState())

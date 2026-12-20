import { useMemo, useState } from 'react'
import {
  Bath, Bed, Brain, ChevronRight, Droplets, Flame, Footprints, HeartPulse, type LucideIcon, Moon, Snowflake, Sparkles, Trash2, Waves, Wind,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ColumnChart } from '@/components/charts'
import { WhoopStatus } from '@/components/WhoopPanel'
import { deleteRecovery, logRecovery, saveCheckIn, type CheckIn } from '@/lib/actions'
import { play, playRoutine } from '@/lib/player'
import {
  ACTIVITIES, ACTIVITY_BY_ID, BASICS, BREATHS, feelScore, muscleRecovery, readiness, readinessAdvice, recoveryTone,
} from '@/lib/recovery'
import { closeSheet, openSheet } from '@/lib/sheets'
import { exerciseInfo, getDoc, useApp } from '@/lib/store'
import { toast } from '@/lib/toast'
import type { RecoveryDay } from '@/lib/types'
import { fmt, fmtDate, isoOf, parseISO, startOfWeek, todayISO } from '@/lib/units'
import { cn } from '@/lib/utils'

export const ACTIVITY_ICON: Record<string, LucideIcon> = {
  sauna: Flame, cold: Snowflake, breath: Wind, nap: Bed, walk: Footprints, 'massage-gun': HeartPulse, foam: Waves,
  stretch: Sparkles, bath: Bath, 'legs-up': Droplets, meditation: Brain, massage: HeartPulse,
}

const TONE = {
  good: { text: 'text-emerald-400', bar: 'bg-emerald-400', ring: 'stroke-emerald-400' },
  ok: { text: 'text-amber-300', bar: 'bg-amber-300', ring: 'stroke-amber-300' },
  low: { text: 'text-rose-400', bar: 'bg-rose-400', ring: 'stroke-rose-400' },
}

export default function RecoveryScreen() {
  const { recovery, workouts } = useApp()
  const today = recovery.find((d) => d.date === todayISO())
  const score = readiness(today)
  const muscles = useMemo(() => muscleRecovery(workouts, (id) => exerciseInfo(id).muscle), [workouts])
  const fresh = muscles.filter((m) => m.pct >= 0.85).map((m) => m.muscle)
  const week = startOfWeek()
  const weekDays = recovery.filter((d) => parseISO(d.date).getTime() >= week)
  const weekActs = weekDays.flatMap((d) => d.activities)
  const weekMin = weekActs.reduce((n, a) => n + a.minutes, 0)
  const sleeps = weekDays.map((d) => d.sleepHours).filter((h): h is number => h != null)
  const avgSleep = sleeps.length ? sleeps.reduce((a, b) => a + b, 0) / sleeps.length : null
  const sleepData = useMemo(() => {
    const out: { label: string; value: number; tip: string }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const iso = isoOf(d.getTime())
      const h = recovery.find((r) => r.date === iso)?.sleepHours ?? 0
      out.push({ label: i % 2 ? '' : String(d.getDate()), value: h, tip: fmtDate(d.getTime(), { weekday: 'short', month: 'short', day: 'numeric' }) })
    }
    return out
  }, [recovery])
  const whoopData = useMemo(() => {
    const out: { label: string; value: number; tip: string }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const iso = isoOf(d.getTime())
      out.push({ label: i % 2 ? '' : String(d.getDate()), value: recovery.find((r) => r.date === iso)?.whoop ?? 0, tip: fmtDate(d.getTime(), { weekday: 'short', month: 'short', day: 'numeric' }) })
    }
    return out
  }, [recovery])
  const recent = recovery.flatMap((d) => d.activities.map((a) => ({ ...a, date: d.date }))).sort((a, b) => b.at - a.at).slice(0, 8)

  return (
    <div className="space-y-7">
      <header className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Sleep, readiness, recovery work</p>
        <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">Recovery</h1>
      </header>

      <WhoopStatus />

      {score == null ? (
        <button
          onClick={() => openSheet({ kind: 'checkin' })}
          className="flex w-full items-center gap-4 rounded-3xl bg-primary p-5 text-left text-primary-foreground shadow-[0_16px_44px_-14px] shadow-primary/70 outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-[0.99]"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/20"><Moon className="size-7" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-2xl font-extrabold">How do you feel today?</span>
            <span className="block text-sm opacity-85">Enter your WHOOP recovery %, or answer 4 quick questions. Get today’s readiness.</span>
          </span>
          <ChevronRight className="size-6 shrink-0" />
        </button>
      ) : (
        <Readiness score={score} day={today!} />
      )}

      <section className="rounded-2xl bg-card p-4">
        <div className="mb-1 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Muscle recovery</h2>
          <span className="text-xs text-muted-foreground">from your logged sets</span>
        </div>
        <p className="mb-3 text-sm text-muted-foreground">
          {fresh.length === muscles.length ? 'Everything is fresh. Train whatever you like.' : fresh.length ? <>Ready to train: <span className="text-foreground">{fresh.join(', ')}</span></> : 'Everything is still recovering. A light day or mobility is a good idea.'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {muscles.map((m) => {
            const tone = TONE[recoveryTone(m.pct)]
            return (
              <div key={m.muscle} className="rounded-xl bg-secondary/70 p-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-semibold">{m.muscle}</span>
                  <span className={cn('text-sm font-bold tabular-nums', tone.text)}>{Math.round(m.pct * 100)}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background" role="meter" aria-label={`${m.muscle} recovery`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(m.pct * 100)}>
                  <div className={cn('h-full rounded-full', tone.bar)} style={{ width: `${Math.max(4, m.pct * 100)}%` }} />
                </div>
                <div className="mt-1.5 truncate text-xs text-muted-foreground">{m.hoursLeft > 0 ? `Ready in ~${Math.ceil(m.hoursLeft)} h` : m.lastAt ? `Trained ${fmtDate(m.lastAt, { weekday: 'short' })}` : 'Fresh'}</div>
              </div>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">Recovery tools</h2>
        <div className="grid grid-cols-3 gap-2">
          {ACTIVITIES.map((a) => {
            const Icon = ACTIVITY_ICON[a.id] ?? Sparkles
            return (
              <button
                key={a.id}
                onClick={() => openSheet({ kind: 'activity', id: a.id })}
                className="flex flex-col items-center gap-2 rounded-2xl bg-card px-2 py-4 text-center outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
              >
                <Icon className="size-6 text-primary" />
                <span className="text-sm font-semibold leading-tight">{a.name}</span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2 text-center">
        {[
          ['This week', `${weekMin} min`],
          ['Sessions', String(weekActs.length)],
          ['Avg sleep', avgSleep != null ? `${fmt(avgSleep)} h` : '–'],
        ].map(([l, v]) => (
          <div key={l} className="rounded-2xl bg-card p-3">
            <div className="font-display text-2xl font-extrabold">{v}</div>
            <div className="text-xs text-muted-foreground">{l}</div>
          </div>
        ))}
      </section>

      {recovery.some((d) => d.whoop != null) && (
        <section className="rounded-2xl bg-card p-4">
          <h2 className="mb-2 font-display text-lg font-bold">WHOOP recovery, last 2 weeks</h2>
          <ColumnChart data={whoopData} format={(v) => `${v}%`} label="WHOOP recovery per day" height={150} />
        </section>
      )}

      {recovery.some((d) => d.sleepHours != null) && (
        <section className="rounded-2xl bg-card p-4">
          <h2 className="mb-2 font-display text-lg font-bold">Sleep, last 2 weeks</h2>
          <ColumnChart data={sleepData} format={(v) => `${fmt(v)} h`} label="Hours of sleep per night" height={150} />
        </section>
      )}

      {recent.length > 0 && (
        <section>
          <h2 className="mb-2 font-display text-lg font-bold">Recent</h2>
          <div className="overflow-hidden rounded-2xl bg-card">
            {recent.map((a, i) => {
              const info = ACTIVITY_BY_ID.get(a.type)
              const Icon = ACTIVITY_ICON[a.type] ?? Sparkles
              return (
                <div key={a.id} className={cn('flex items-center gap-3 py-2 pl-4 pr-1', i > 0 && 'border-t border-border')}>
                  <Icon className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{info?.name ?? a.type}</span>
                    <span className="block text-sm text-muted-foreground">{fmtDate(a.at)} · {a.minutes} min</span>
                  </span>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${info?.name ?? a.type}`} className="text-muted-foreground" onClick={() => deleteRecovery(a.date, a.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section className="rounded-2xl bg-card p-4">
        <h2 className="mb-3 font-display text-lg font-bold">Recovery basics</h2>
        <dl className="space-y-2.5">
          {BASICS.map(([k, v]) => (
            <div key={k}>
              <dt className="font-semibold">{k}</dt>
              <dd className="text-sm text-muted-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">General guidance, not medical advice. Check with a doctor before sauna or cold exposure if you have a heart condition or are pregnant.</p>
      </section>
    </div>
  )
}

function Readiness({ score, day }: { score: number; day: RecoveryDay }) {
  const whoop = day.whoop != null
  const a = readinessAdvice(score, whoop)
  const feel = whoop ? feelScore(day) : null
  const tone = TONE[a.tone]
  const r = 42
  const c = 2 * Math.PI * r
  return (
    <section className="rounded-3xl bg-card p-5">
      <div className="flex items-center gap-4">
        <div className="relative grid size-24 shrink-0 place-items-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
            <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-secondary" />
            <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" strokeLinecap="round" className={tone.ring} strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
          </svg>
          <span className="font-display text-3xl font-extrabold tabular-nums">{score}{whoop && <span className="text-base">%</span>}</span>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{whoop ? 'WHOOP recovery' : 'Today’s readiness'}</p>
          <p className={cn('font-display text-2xl font-extrabold', tone.text)}>{a.label}</p>
          <p className="text-sm text-muted-foreground">{a.advice}</p>
        </div>
      </div>
      {(day.hrv != null || day.rhr != null || day.strain != null || day.sleepPerf != null) && (
        <div className="mt-4 grid grid-cols-4 gap-1.5 text-center">
          {([
            ['HRV', day.hrv != null ? `${day.hrv}` : '–', 'ms'],
            ['Resting HR', day.rhr != null ? `${day.rhr}` : '–', 'bpm'],
            ['Sleep', day.sleepPerf != null ? `${Math.round(day.sleepPerf)}` : '–', '%'],
            ['Strain', day.strain != null ? fmt(day.strain) : '–', ''],
          ] as const).map(([l, v, u]) => (
            <div key={l} className="rounded-xl bg-secondary/70 px-1 py-2">
              <div className="font-display text-lg font-extrabold tabular-nums">{v}<span className="text-xs font-semibold text-muted-foreground">{v !== '–' ? ` ${u}` : ''}</span></div>
              <div className="truncate text-[11px] text-muted-foreground">{l}</div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
        <span>{day.whoopSynced ? 'From WHOOP · ' : ''}{day.sleepHours != null ? `${fmt(day.sleepHours)} h sleep` : 'No sleep logged'}{day.soreness != null ? ` · soreness ${day.soreness}/5` : ''}{feel != null ? ` · feel ${feel}` : ''}</span>
        <Button variant="ghost" size="sm" className="text-primary" onClick={() => openSheet({ kind: 'checkin' })}>Edit</Button>
      </div>
    </section>
  )
}

/* ---------- check-in ---------- */

const SCALES: { key: keyof Omit<CheckIn, 'sleepHours'>; label: string; low: string; high: string; good: 'high' | 'low' }[] = [
  { key: 'sleepQuality', label: 'Sleep quality', low: 'Poor', high: 'Great', good: 'high' },
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Full', good: 'high' },
  { key: 'soreness', label: 'Muscle soreness', low: 'None', high: 'Very sore', good: 'low' },
  { key: 'stress', label: 'Stress', low: 'Calm', high: 'Very stressed', good: 'low' },
]

export function CheckInSheet() {
  const date = todayISO()
  const cur = getDoc<RecoveryDay>(`rec-${date}`)
  const last = useApp().recovery.find((d) => d.sleepHours != null)
  const [c, setC] = useState<CheckIn>({
    sleepHours: cur?.sleepHours ?? last?.sleepHours ?? 7.5,
    sleepQuality: cur?.sleepQuality ?? null,
    energy: cur?.energy ?? null,
    soreness: cur?.soreness ?? null,
    stress: cur?.stress ?? null,
    whoop: cur?.whoop ?? null,
  })
  const [whoopText, setWhoopText] = useState(cur?.whoop != null ? String(cur.whoop) : '')
  const whoopNum = whoopText.trim() === '' ? null : Math.round(Number(whoopText))
  const whoopOk = whoopNum != null && Number.isFinite(whoopNum) && whoopNum >= 0 && whoopNum <= 100
  const whoopBad = whoopText.trim() !== '' && !whoopOk
  const answered = SCALES.every((s) => c[s.key] != null)
  const complete = !whoopBad && (whoopOk || answered)
  const zone = whoopOk ? (whoopNum! >= 67 ? 'bg-emerald-500 text-white' : whoopNum! >= 34 ? 'bg-amber-400 text-black' : 'bg-rose-500 text-white') : 'bg-secondary text-muted-foreground'

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle className="text-2xl">Morning check-in</DialogTitle>
        <DialogDescription>Takes 20 seconds. Do it at the same time each day.</DialogDescription>
      </DialogHeader>

      <div className="rounded-2xl bg-secondary/60 p-4">
        <label htmlFor="whoop" className="mb-1 block font-semibold">WHOOP recovery %</label>
        <p className="mb-3 text-sm text-muted-foreground">Optional. Open the WHOOP app and type today’s Recovery here. With it, the four questions below are optional too.</p>
        <div className="flex items-center gap-3">
          <input
            id="whoop"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            placeholder="e.g. 72"
            value={whoopText}
            onChange={(e) => setWhoopText(e.target.value.replace(/[^0-9]/g, ''))}
            aria-invalid={whoopBad}
            style={{ fontSize: 30, lineHeight: 1 }}
            className="h-14 w-28 rounded-xl border border-input bg-background px-3 text-center font-display text-3xl font-extrabold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="text-2xl font-bold text-muted-foreground">%</span>
          <span className={cn('ml-auto rounded-full px-3 py-1.5 text-sm font-bold', zone)}>
            {whoopBad ? '0–100 only' : whoopOk ? (whoopNum! >= 67 ? 'Green' : whoopNum! >= 34 ? 'Yellow' : 'Red') : 'No WHOOP'}
          </span>
        </div>
      </div>

      <div>
        <div className="mb-2 font-semibold">Hours of sleep</div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="icon" aria-label="Less sleep" onClick={() => setC({ ...c, sleepHours: Math.max(0, (c.sleepHours ?? 7.5) - 0.5) })}>−</Button>
          <div className="flex-1 text-center font-display text-4xl font-extrabold tabular-nums" aria-live="polite">{fmt(c.sleepHours ?? 0)}<span className="text-lg text-muted-foreground"> h</span></div>
          <Button variant="secondary" size="icon" aria-label="More sleep" onClick={() => setC({ ...c, sleepHours: Math.min(14, (c.sleepHours ?? 7.5) + 0.5) })}>+</Button>
        </div>
      </div>

      {SCALES.map((s) => (
        <div key={s.key} role="radiogroup" aria-label={s.label}>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="font-semibold">{s.label}</span>
            <span className="text-xs text-muted-foreground">1 = {s.low} · 5 = {s.high}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((v) => {
              const goodness = s.good === 'high' ? v : 6 - v
              const on = c[s.key] === v
              return (
                <button
                  key={v}
                  role="radio"
                  aria-checked={on}
                  aria-label={`${s.label} ${v}`}
                  onClick={() => setC({ ...c, [s.key]: v })}
                  className={cn(
                    'h-12 rounded-xl text-lg font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? (goodness >= 4 ? 'bg-emerald-500 text-white' : goodness === 3 ? 'bg-amber-400 text-black' : 'bg-rose-500 text-white') : 'bg-secondary text-muted-foreground',
                  )}
                >
                  {v}
                </button>
              )
            })}
          </div>
        </div>
      ))}

      <Button
        size="lg"
        className="h-14 text-lg"
        disabled={!complete}
        onClick={() => {
          const saved = { ...c, whoop: whoopOk ? whoopNum : null }
          saveCheckIn(date, saved)
          closeSheet()
          const sc = readiness({ ...(cur as RecoveryDay), ...saved } as RecoveryDay)
          if (sc != null) toast({ title: saved.whoop != null ? `WHOOP recovery ${sc}%` : `Readiness ${sc}`, body: readinessAdvice(sc, saved.whoop != null).label })
        }}
      >
        {complete ? 'Save check-in' : whoopBad ? 'WHOOP recovery is 0–100' : 'Add WHOOP % or answer all four'}
      </Button>
    </div>
  )
}

/* ---------- one activity ---------- */

export function ActivitySheet({ id }: { id: string }) {
  const a = ACTIVITY_BY_ID.get(id)
  const [min, setMin] = useState(a?.minutes ?? 10)
  const [pattern, setPattern] = useState(BREATHS[0].id)
  if (!a) return null
  const Icon = ACTIVITY_ICON[a.id] ?? Sparkles
  const step = min >= 20 ? 5 : 1

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/15"><Icon className="size-6 text-primary" /></span>
          <div className="min-w-0 text-left">
            <DialogTitle className="text-2xl">{a.name}</DialogTitle>
            <DialogDescription>{a.dose}</DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <ul className="space-y-2">
        {a.tips.map((t, i) => (
          <li key={i} className="flex gap-2.5 leading-snug"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{t}</li>
        ))}
      </ul>

      {a.mode === 'breath' && (
        <div className="space-y-2" role="radiogroup" aria-label="Breathing pattern">
          {BREATHS.map((b) => (
            <button
              key={b.id}
              role="radio"
              aria-checked={pattern === b.id}
              onClick={() => setPattern(b.id)}
              className={cn('w-full rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring', pattern === b.id ? 'bg-primary/15 ring-2 ring-primary' : 'bg-secondary')}
            >
              <div className="font-semibold">{b.name}</div>
              <div className="text-sm text-muted-foreground">{b.blurb}</div>
            </button>
          ))}
        </div>
      )}

      {a.mode !== 'mobility' && (
        <div className="flex items-center gap-3 rounded-xl bg-secondary p-2">
          <Button variant="ghost" size="icon" aria-label="Fewer minutes" onClick={() => setMin(Math.max(1, min - step))}>−</Button>
          <div className="flex-1 text-center font-display text-3xl font-extrabold tabular-nums">{min}<span className="text-base text-muted-foreground"> min</span></div>
          <Button variant="ghost" size="icon" aria-label="More minutes" onClick={() => setMin(Math.min(180, min + (min >= 20 ? 5 : 1)))}>+</Button>
        </div>
      )}

      <div className="grid gap-2">
        {a.mode === 'timer' && <Button size="lg" className="h-14 text-lg" onClick={() => play({ kind: 'timer', activity: a.id, minutes: min })}>Start {min} min timer</Button>}
        {a.mode === 'breath' && <Button size="lg" className="h-14 text-lg" onClick={() => play({ kind: 'breath', pattern, minutes: min })}>Start guided breathing</Button>}
        {a.mode === 'mobility' && a.routine && <Button size="lg" className="h-14 text-lg" onClick={() => playRoutine(a.routine!)}>Start guided routine</Button>}
        {a.mode !== 'mobility' && (
          <Button
            variant={a.mode === 'log' ? 'default' : 'secondary'}
            size="lg"
            onClick={() => {
              logRecovery(todayISO(), a.id, min)
              closeSheet()
              toast({ title: `${a.name} logged`, body: `${min} min added to today` })
            }}
          >
            Already done? Log {min} min
          </Button>
        )}
      </div>
    </div>
  )
}

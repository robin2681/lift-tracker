import { useMemo } from 'react'
import { ChevronRight, Dumbbell, Flame, Play, Plus, Settings as Cog } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { WorkoutCard } from '@/components/Details'
import { InstallHint } from '@/components/InstallHint'
import { blankRoutine, copyProgram, startWorkout } from '@/lib/actions'
import { useNow } from '@/lib/hooks'
import { PROGRAMS } from '@/lib/programs'
import { navigate } from '@/lib/route'
import { openSheet } from '@/lib/sheets'
import { weekStreak } from '@/lib/stats'
import { exerciseInfo, useApp } from '@/lib/store'
import { toast } from '@/lib/toast'
import type { Routine } from '@/lib/types'
import { fmtClock, fmtDate, startOfWeek } from '@/lib/units'
import { cn } from '@/lib/utils'
import { SuggestionCard, suggestMobility } from '@/screens/Mobility'

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export default function HomeScreen() {
  const st = useApp()
  const { active, routines, workouts, settings } = st
  const now = useNow()
  const week = startOfWeek()
  const thisWeek = workouts.filter((w) => w.startedAt >= week)
  const daysDone = new Set(thisWeek.map((w) => (new Date(w.startedAt).getDay() + 6) % 7))
  const today = (new Date().getDay() + 6) % 7
  const streak = useMemo(() => weekStreak(workouts), [workouts])
  const goal = settings.weeklyGoal

  function start(r?: Routine) {
    startWorkout(r ? { routine: r } : {})
    navigate('workout')
  }

  return (
    <div className="space-y-7">
      <header className="flex items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{fmtDate(now, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">{active ? 'Keep going' : 'Ready to lift?'}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {streak > 0 && (
            <div className="flex items-center gap-1.5 rounded-full bg-card px-3 py-2 text-sm font-semibold" title="Weeks in a row with at least one workout">
              <Flame className="size-4 text-primary" /> {streak} wk
            </div>
          )}
          <a href="#settings" aria-label="Settings" className="grid size-10 place-items-center rounded-full bg-card text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <Cog className="size-5" />
          </a>
        </div>
      </header>

      <InstallHint />

      {active ? (
        <button
          onClick={() => navigate('workout')}
          className="group relative flex w-full flex-col gap-5 overflow-hidden rounded-3xl bg-primary p-6 text-left text-primary-foreground shadow-[0_16px_44px_-14px] shadow-primary/70 outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white"
        >
          <Dumbbell className="absolute -right-8 -top-8 size-48 rotate-[-25deg] opacity-[0.13]" strokeWidth={1.25} />
          <span className="text-sm font-medium opacity-85">{active.name} · {active.exercises.length} exercises</span>
          <span className="font-display text-6xl font-extrabold tabular-nums leading-none">{fmtClock((now - active.startedAt) / 1000)}</span>
          <span className="flex items-center gap-2 font-semibold">Resume workout <ChevronRight className="size-5 transition-transform group-hover:translate-x-1" /></span>
        </button>
      ) : (
        <button
          onClick={() => start()}
          className="group relative flex h-48 w-full flex-col justify-between overflow-hidden rounded-3xl bg-primary p-6 text-left text-primary-foreground shadow-[0_16px_44px_-14px] shadow-primary/70 outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white"
        >
          <Dumbbell className="absolute -right-8 -top-8 size-52 rotate-[-25deg] opacity-[0.13]" strokeWidth={1.25} />
          <span className="grid size-14 place-items-center rounded-full bg-white/20">
            <Play className="ml-0.5 size-7 fill-current" />
          </span>
          <span>
            <span className="block font-display text-3xl font-extrabold">Start empty workout</span>
            <span className="text-sm opacity-85">Add exercises as you go</span>
          </span>
        </button>
      )}

      <section className="rounded-2xl bg-card p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold">This week</h2>
          <span className="text-sm text-muted-foreground">
            <b className="text-foreground">{thisWeek.length}</b> of {goal} workouts
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map((d, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <span className={cn('text-xs', i === today ? 'font-bold text-foreground' : 'text-muted-foreground')}>{d}</span>
              <span
                className={cn(
                  'grid size-9 place-items-center rounded-full',
                  daysDone.has(i) ? 'bg-primary text-primary-foreground' : i === today ? 'ring-2 ring-primary/60' : 'bg-secondary',
                )}
                aria-label={daysDone.has(i) ? 'Workout done' : undefined}
              >
                {daysDone.has(i) && <Dumbbell className="size-4" />}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={thisWeek.length} aria-label="Weekly goal">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(100, (thisWeek.length / goal) * 100)}%` }} />
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Mobility</h2>
          <a href="#mobility" className="text-sm font-semibold text-primary outline-none focus-visible:underline">See all</a>
        </div>
        <SuggestionCard s={suggestMobility(st)} />
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">My routines</h2>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => openSheet({ kind: 'routine', routine: blankRoutine() })}>
            <Plus className="size-4" /> New
          </Button>
        </div>
        {routines.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
            Save a routine to start a planned workout in one tap. Build your own, or add one of the starters below.
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {routines.map((r) => (
            <div key={r.id} className="flex flex-col rounded-2xl bg-card p-4">
              <button className="min-w-0 flex-1 text-left outline-none focus-visible:underline" onClick={() => openSheet({ kind: 'routine', routine: r })} aria-label={`Edit ${r.name}`}>
                <div className="truncate text-[17px] font-semibold">{r.name}</div>
                <div className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {r.exercises.map((e) => exerciseInfo(e.exerciseId).name).join(', ') || 'No exercises yet'}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{r.lastUsedAt ? `Last done ${fmtDate(r.lastUsedAt, { month: 'short', day: 'numeric' })}` : 'Not done yet'}</div>
              </button>
              <Button className="mt-3 w-full" disabled={!!active || !r.exercises.length} onClick={() => start(r)}>
                <Play className="size-4 fill-current" /> Start
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Starter routines</h2>
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
          {PROGRAMS.map((p) => (
            <div key={p.key} className="flex w-60 shrink-0 snap-start flex-col rounded-2xl border border-border p-4">
              <div className="font-semibold">{p.name}</div>
              <div className="text-sm text-muted-foreground">{p.blurb}</div>
              <div className="mt-2 flex-1 text-xs text-muted-foreground">
                {p.exercises.map((e) => `${exerciseInfo(e.id).name} ${e.sets}×${e.reps ?? `${e.seconds}s`}`).join(' · ')}
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => {
                  copyProgram(p.key)
                  toast({ title: `${p.name} added to My routines` })
                }}
              >
                <Plus className="size-4" /> Add to my routines
              </Button>
            </div>
          ))}
        </div>
      </section>

      {workouts[0] && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Last workout</h2>
            <Button variant="link" size="sm" className="px-0" onClick={() => navigate('history')}>All history</Button>
          </div>
          <WorkoutCard w={workouts[0]} onClick={() => openSheet({ kind: 'workout', id: workouts[0].id })} />
        </section>
      )}
    </div>
  )
}

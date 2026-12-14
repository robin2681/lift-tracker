import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Dumbbell, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { db, fmtDate, fmtDuration, fmtNum, getActiveWorkout, startWorkout, UNIT, volume } from '@/lib/db'
import { navigate, useNow } from '@/lib/route'
import { WorkoutSummaryCard } from '@/screens/History'

function startOfWeek() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // Monday
  return d.getTime()
}

export default function HomeScreen() {
  const active = useLiveQuery(getActiveWorkout)
  const now = useNow()

  const week = useLiveQuery(async () => {
    const since = startOfWeek()
    const workouts = await db.workouts.where('startedAt').aboveOrEqual(since).filter((w) => w.endedAt > 0).toArray()
    const ids = new Set(workouts.map((w) => w.id))
    const sets = await db.sets.filter((s) => s.done && ids.has(s.workoutId)).toArray()
    return { workouts: workouts.length, sets: sets.length, volume: volume(sets) }
  })

  const recent = useLiveQuery(async () =>
    (await db.workouts.orderBy('startedAt').reverse().filter((w) => w.endedAt > 0).limit(3).toArray()),
  )

  async function start() {
    await startWorkout()
    navigate('workout')
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">{fmtDate(now, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">
          {active ? 'Workout in progress' : 'Ready to lift?'}
        </h1>
      </header>

      {active ? (
        <button
          onClick={() => navigate('workout')}
          className="group relative flex w-full flex-col gap-6 overflow-hidden rounded-2xl bg-primary p-6 text-left text-primary-foreground shadow-[0_12px_40px_-12px] shadow-primary/60 outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white"
        >
          <Dumbbell className="absolute -right-6 -top-6 size-40 rotate-[-20deg] opacity-15" strokeWidth={1.5} />
          <span className="text-sm font-medium opacity-85">{active.name}</span>
          <span className="font-display text-5xl font-extrabold tabular-nums">{fmtDuration(now - active.startedAt)}</span>
          <span className="flex items-center gap-2 font-semibold">
            Resume workout <ChevronRight className="size-5 transition-transform group-hover:translate-x-1" />
          </span>
        </button>
      ) : (
        <button
          onClick={start}
          className="group relative flex h-44 w-full flex-col justify-between overflow-hidden rounded-2xl bg-primary p-6 text-left text-primary-foreground shadow-[0_12px_40px_-12px] shadow-primary/60 outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white"
        >
          <Dumbbell className="absolute -right-6 -top-6 size-44 rotate-[-20deg] opacity-15" strokeWidth={1.5} />
          <span className="grid size-14 place-items-center rounded-full bg-white/20">
            <Play className="ml-0.5 size-7 fill-current" />
          </span>
          <span>
            <span className="block font-display text-3xl font-extrabold">Start workout</span>
            <span className="text-sm opacity-85">Empty session · add exercises as you go</span>
          </span>
        </button>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">This week</h2>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Workouts" value={week ? String(week.workouts) : '–'} />
          <Stat label="Sets" value={week ? String(week.sets) : '–'} />
          <Stat label={`Volume, ${UNIT}`} value={week ? compact(week.volume) : '–'} />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Recent</h2>
          {!!recent?.length && (
            <Button variant="link" size="sm" className="px-0" onClick={() => navigate('history')}>
              See all
            </Button>
          )}
        </div>
        {recent?.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-5 text-center text-muted-foreground">
            Finished workouts show up here.
          </p>
        )}
        <div className="space-y-3">
          {recent?.map((w) => <WorkoutSummaryCard key={w.id} workout={w} />)}
        </div>
      </section>
    </div>
  )
}

function compact(n: number) {
  return n >= 10000 ? `${fmtNum(Math.round(n / 100) / 10)}k` : n.toLocaleString()
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-card p-4">
      <div className="font-display text-2xl font-extrabold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

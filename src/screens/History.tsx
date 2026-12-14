import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Clock, Weight } from 'lucide-react'
import { db, fmtDate, fmtDurationShort, fmtNum, UNIT, volume, type Workout } from '@/lib/db'
import { cn } from '@/lib/utils'

export default function HistoryScreen() {
  const workouts = useLiveQuery(() => db.workouts.orderBy('startedAt').reverse().filter((w) => w.endedAt > 0).toArray())

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">History</h1>
      {workouts?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="font-semibold">No workouts yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Finish your first workout and it will be saved here.</p>
        </div>
      )}
      <div className="space-y-3">
        {workouts?.map((w) => <WorkoutSummaryCard key={w.id} workout={w} />)}
      </div>
    </div>
  )
}

export function WorkoutSummaryCard({ workout }: { workout: Workout }) {
  const [open, setOpen] = useState(false)
  const detail = useLiveQuery(async () => {
    const [entries, sets, exercises] = await Promise.all([
      db.entries.where('workoutId').equals(workout.id).sortBy('position'),
      db.sets.where('workoutId').equals(workout.id).filter((s) => s.done).toArray(),
      db.exercises.toArray(),
    ])
    const names = new Map(exercises.map((e) => [e.id, e.name]))
    return {
      volume: volume(sets),
      lines: entries.map((e) => {
        const es = sets.filter((s) => s.entryId === e.id).sort((a, b) => a.position - b.position)
        return { id: e.id, name: names.get(e.exerciseId) ?? 'Exercise', sets: es }
      }),
    }
  }, [workout.id])

  return (
    <div className="overflow-hidden rounded-lg bg-card">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-4 text-left outline-none focus-visible:bg-secondary"
      >
        <div className="flex-1 space-y-1">
          <div className="text-xs font-medium text-muted-foreground">{fmtDate(workout.startedAt)}</div>
          <div className="font-semibold">{workout.name}</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Clock className="size-4" />{fmtDurationShort(workout.endedAt - workout.startedAt)}</span>
            <span className="inline-flex items-center gap-1.5"><Weight className="size-4" />{(detail?.volume ?? 0).toLocaleString()} {UNIT}</span>
          </div>
          {!open && detail && (
            <div className="pt-1 text-sm text-muted-foreground">
              {detail.lines.map((l) => `${l.sets.length} × ${l.name}`).join(' · ')}
            </div>
          )}
        </div>
        <ChevronDown className={cn('mt-1 size-5 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && detail && (
        <div className="space-y-4 border-t border-border p-4">
          {detail.lines.map((l) => (
            <div key={l.id}>
              <div className="mb-1.5 font-semibold">{l.name}</div>
              <div className="flex flex-wrap gap-2">
                {l.sets.map((s, i) => (
                  <span key={s.id} className="rounded-md bg-secondary px-2.5 py-1 text-sm tabular-nums">
                    <span className="text-muted-foreground">{i + 1}.</span> {fmtNum(s.weight)} × {fmtNum(s.reps)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { WorkoutCard } from '@/components/Details'
import { openSheet } from '@/lib/sheets'
import { workoutSetCount, workoutVolume } from '@/lib/stats'
import { useApp } from '@/lib/store'
import { fmtThousands, isoOf, toDisplay } from '@/lib/units'
import { cn } from '@/lib/utils'

export default function HistoryScreen() {
  const { workouts, settings } = useApp()
  const [month, setMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
  })
  const [day, setDay] = useState<string | null>(null)
  const m = new Date(month)
  const next = new Date(m.getFullYear(), m.getMonth() + 1, 1).getTime()
  const inMonth = workouts.filter((w) => w.startedAt >= month && w.startedAt < next)
  const byDay = useMemo(() => {
    const map = new Map<string, number>()
    for (const w of inMonth) map.set(isoOf(w.startedAt), (map.get(isoOf(w.startedAt)) ?? 0) + 1)
    return map
  }, [inMonth])
  const shown = day ? inMonth.filter((w) => isoOf(w.startedAt) === day) : inMonth
  const lead = (m.getDay() + 6) % 7
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()
  const today = isoOf(Date.now())
  const u = settings.unit
  const shift = (d: number) => {
    setMonth(new Date(m.getFullYear(), m.getMonth() + d, 1).getTime())
    setDay(null)
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">History</h1>

      <section className="rounded-2xl bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft className="size-5" /></Button>
          <div className="text-center">
            <div className="font-display text-lg font-bold">{m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
            <div className="text-xs text-muted-foreground">
              {inMonth.length} workout{inMonth.length === 1 ? '' : 's'} · {inMonth.reduce((n, w) => n + workoutSetCount(w), 0)} sets · {fmtThousands(toDisplay(inMonth.reduce((n, w) => n + workoutVolume(w), 0), u))} {u}
            </div>
          </div>
          <Button variant="ghost" size="icon" aria-label="Next month" disabled={next > Date.now()} onClick={() => shift(1)}><ChevronRight className="size-5" /></Button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="pb-1">{d}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const iso = isoOf(new Date(m.getFullYear(), m.getMonth(), i + 1).getTime())
            const has = byDay.has(iso)
            return (
              <button
                key={iso}
                disabled={!has}
                onClick={() => setDay(day === iso ? null : iso)}
                aria-pressed={day === iso}
                aria-label={`${iso}${has ? `, ${byDay.get(iso)} workout` : ''}`}
                className={cn(
                  'mx-auto grid aspect-square w-full max-w-11 place-items-center rounded-full text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  has ? 'bg-primary font-bold text-primary-foreground' : 'text-foreground/80',
                  day === iso && 'ring-2 ring-foreground ring-offset-2 ring-offset-card',
                  iso === today && !has && 'ring-1 ring-primary',
                )}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      </section>

      {day && (
        <Button variant="secondary" size="sm" onClick={() => setDay(null)}>Show the whole month</Button>
      )}

      {workouts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="font-semibold">No workouts yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Finish a workout and it lands here. You can also import your history from another app in Settings.</p>
        </div>
      ) : shown.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">No workouts this month.</p>
      ) : (
        <div className="space-y-3">
          {shown.map((w) => <WorkoutCard key={w.id} w={w} onClick={() => openSheet({ kind: 'workout', id: w.id })} />)}
        </div>
      )}
    </div>
  )
}

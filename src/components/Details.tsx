import { useMemo, useState } from 'react'
import { Clock, Copy, Dumbbell, Pencil, PersonStanding, Play, Save, Trash2, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/switch'
import { LineChart, type Point } from '@/components/charts'
import { FormGuide } from '@/components/FormGuide'
import { deleteExercise, deleteWorkout, saveWorkoutAsRoutine, startWorkout, updateExercise } from '@/lib/actions'
import { EQUIPMENT } from '@/lib/exercises'
import { useAnalysis } from '@/lib/hooks'
import { routineForMuscles, routineMinutes } from '@/lib/mobility'
import { playRoutine } from '@/lib/player'
import { navigate } from '@/lib/route'
import { closeSheet, openSheet } from '@/lib/sheets'
import { PR_LABEL, sessionsFor, setVolume, workoutSetCount, workoutVolume, type Records } from '@/lib/stats'
import { exerciseInfo, getDoc, useApp } from '@/lib/store'
import { setEditing, toast } from '@/lib/toast'
import type { ExerciseInfo, SetEntry, Unit, Workout } from '@/lib/types'
import { e1rm, fmt, fmtClock, fmtDate, fmtMinutes, fmtThousands, fmtW, toDisplay } from '@/lib/units'
import { cn } from '@/lib/utils'

const setText = (s: SetEntry, info: ExerciseInfo, u: Unit) =>
  info.type === 'time' ? fmtClock(s.seconds) : info.type === 'bodyweight' ? `${s.weight ? `+${fmtW(s.weight, u)} ${u} × ` : ''}${s.reps} reps` : `${fmtW(s.weight, u)} ${u} × ${s.reps}`

const TYPE_TAG: Record<string, string> = { warmup: 'W', drop: 'D', failure: 'F' }

/* ---------- exercise ---------- */

type Metric = 'e1rm' | 'weight' | 'volume' | 'reps' | 'time'

export function ExerciseDetail({ id }: { id: string }) {
  const { workouts, settings } = useApp()
  const u = settings.unit
  const info = exerciseInfo(id)
  const { records, prs } = useAnalysis()
  const rec: Records = records.get(id) ?? { repMaxes: new Map() }
  const sessions = useMemo(() => sessionsFor(workouts, id), [workouts, id])
  const metrics: { value: Metric; label: string }[] =
    info.type === 'weight' ? [{ value: 'e1rm', label: 'Est. 1RM' }, { value: 'weight', label: 'Heaviest' }, { value: 'volume', label: 'Volume' }]
      : info.type === 'bodyweight' ? [{ value: 'reps', label: 'Best set' }, { value: 'volume', label: 'Total reps' }]
        : [{ value: 'time', label: 'Longest' }]
  const [metric, setMetric] = useState<Metric>(metrics[0].value)
  const [name, setName] = useState(info.name)
  const [tab, setTab] = useState<'how' | 'stats'>(sessions.length ? 'stats' : 'how')

  const points: Point[] = useMemo(() => {
    return [...sessions].reverse().map(({ workout, sets }) => {
      const work = sets.filter((s) => s.type !== 'warmup')
      const y =
        metric === 'e1rm' ? Math.max(...work.map((s) => e1rm(s.weight ?? 0, s.reps ?? 0)))
          : metric === 'weight' ? Math.max(...work.map((s) => s.weight ?? 0))
            : metric === 'reps' ? Math.max(...work.map((s) => s.reps ?? 0))
              : metric === 'time' ? Math.max(...work.map((s) => s.seconds ?? 0))
                : info.type === 'bodyweight' ? work.reduce((n, s) => n + (s.reps ?? 0), 0) : work.reduce((n, s) => n + setVolume(s), 0)
      const isWeight = metric === 'e1rm' || metric === 'weight' || (metric === 'volume' && info.type === 'weight')
      return { x: workout.startedAt, y: isWeight ? toDisplay(y, u) : y, tip: `${work.length} sets` }
    })
  }, [sessions, metric, u, info.type])

  const fmtMetric = (v: number) =>
    metric === 'time' ? fmtClock(v) : metric === 'reps' ? `${v} reps` : metric === 'volume' && info.type === 'bodyweight' ? `${v} reps` : `${fmt(v)} ${u}`

  const tiles: [string, string, string?][] =
    info.type === 'weight'
      ? [
          ['Est. 1RM', rec.e1rm ? `${fmt(toDisplay(rec.e1rm.value, u))}` : '–', rec.e1rm ? fmtDate(rec.e1rm.date, { month: 'short', day: 'numeric' }) : undefined],
          ['Heaviest', rec.weight ? `${fmt(toDisplay(rec.weight.value, u))}` : '–', rec.weight ? `× ${rec.weight.reps}` : undefined],
          ['Best set', rec.volume ? `${fmtW(rec.volume.weight, u)}×${rec.volume.reps}` : '–', rec.volume ? `${fmtThousands(toDisplay(rec.volume.value, u))} ${u}` : undefined],
        ]
      : info.type === 'bodyweight'
        ? [['Most reps', rec.reps ? String(rec.reps.value) : '–'], ['Most added', rec.weight ? `${fmtW(rec.weight.value, u)} ${u}` : '–'], ['Sessions', String(sessions.length)]]
        : [['Longest', rec.time ? fmtClock(rec.time.value) : '–'], ['Sessions', String(sessions.length)], ['', '']]

  const used = sessions.length > 0

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle className="text-2xl">{info.name}</DialogTitle>
        <DialogDescription>
          {info.muscle} · {EQUIPMENT.find((e) => e.id === info.equipment)?.label} · {sessions.length} session{sessions.length === 1 ? '' : 's'}
        </DialogDescription>
      </DialogHeader>

      <Segmented label="Section" value={tab} onChange={setTab} options={[{ value: 'how', label: 'How to & video' }, { value: 'stats', label: 'History & records' }]} />

      {tab === 'how' ? <FormGuide id={id} /> : <>
      <div className="grid grid-cols-3 gap-2">
        {tiles.filter((t) => t[0]).map(([l, v, sub]) => (
          <div key={l} className="rounded-lg bg-secondary p-3">
            <div className="text-xs text-muted-foreground">{l}{l === 'Est. 1RM' || l === 'Heaviest' ? ` · ${u}` : ''}</div>
            <div className="truncate font-display text-xl font-extrabold">{v}</div>
            {sub && <div className="truncate text-xs text-muted-foreground">{sub}</div>}
          </div>
        ))}
      </div>

      {used ? (
        <div className="space-y-3">
          {metrics.length > 1 && <Segmented label="Chart metric" value={metric} onChange={setMetric} options={metrics} />}
          <LineChart points={points} format={fmtMetric} label={`${info.name}: ${metrics.find((m) => m.value === metric)?.label} over time`} />
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Log this exercise once and its charts and records appear here.</p>
      )}

      {info.type === 'weight' && rec.repMaxes.size > 0 && (
        <section>
          <h3 className="mb-2 font-display font-bold">Rep records</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {[...rec.repMaxes.entries()].sort((a, b) => a[0] - b[0]).map(([reps, b]) => (
              <div key={reps} className="rounded-lg border border-border px-3 py-2">
                <div className="text-xs text-muted-foreground">{reps} rep{reps > 1 ? 's' : ''}</div>
                <div className="font-semibold tabular-nums">{fmtW(b.value, u)} {u}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {used && (
        <section>
          <h3 className="mb-2 font-display font-bold">History</h3>
          <div className="space-y-2">
            {sessions.slice(0, 50).map(({ workout, sets }) => (
              <button
                key={workout.id}
                onClick={() => openSheet({ kind: 'workout', id: workout.id })}
                className="w-full rounded-lg bg-secondary/60 p-3 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-semibold">{fmtDate(workout.startedAt)}</span>
                  <span className="text-muted-foreground">{workout.name}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sets.map((s) => (
                    <span key={s.id} className={cn('inline-flex items-center gap-1 rounded-md bg-background px-2 py-0.5 text-[13px] tabular-nums', s.type === 'warmup' && 'text-muted-foreground')}>
                      {TYPE_TAG[s.type] && <b className="text-muted-foreground">{TYPE_TAG[s.type]}</b>}
                      {setText(s, info, u)}
                      {prs.has(s.id) && <Trophy className="size-3.5 text-primary" aria-label="Personal record" />}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {info.custom && (
        <section className="space-y-2 border-t border-border pt-4">
          <h3 className="font-display font-bold">Custom exercise</h3>
          <div className="flex gap-2">
            <Input id="rename-exercise" value={name} onChange={(e) => setName(e.target.value)} aria-label="Exercise name" />
            <Button variant="secondary" disabled={!name.trim() || name === info.name} onClick={() => { updateExercise(id, { name: name.trim() }); toast({ title: 'Renamed' }) }}>Rename</Button>
          </div>
          {!used && (
            <Button variant="ghost" className="text-destructive" onClick={() => { deleteExercise(id); closeSheet() }}>
              <Trash2 className="size-4" /> Delete exercise
            </Button>
          )}
        </section>
      )}
      </>}
    </div>
  )
}

/* ---------- workout ---------- */

function CoolDown({ muscles }: { muscles: string[] }) {
  const r = routineForMuscles(muscles, 'cooldown')
  return (
    <button
      onClick={() => playRoutine(r.id)}
      className="mt-4 flex h-12 w-full items-center gap-2 rounded-xl bg-white/20 px-4 text-left font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-[0.99]"
    >
      <PersonStanding className="size-5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">Cool down · {routineMinutes(r)} min guided stretch</span>
      <Play className="size-4 shrink-0 fill-current" />
    </button>
  )
}

export function WorkoutDetail({ id }: { id: string }) {
  const { settings, active } = useApp()
  const { prs } = useAnalysis()
  const w = getDoc<Workout>(id)
  const [confirmDelete, setConfirmDelete] = useState(false)
  if (!w || w.deleted) return <p className="py-10 text-center text-muted-foreground">This workout was deleted.</p>
  const u = settings.unit
  const prList = w.exercises.flatMap((e) => e.sets.filter((s) => prs.has(s.id)).map((s) => ({ e, s, kinds: prs.get(s.id)! })))
  const fresh = Date.now() - w.endedAt < 10 * 60_000

  const text = () =>
    [
      `${w.name} · ${fmtDate(w.startedAt)}`,
      `${fmtMinutes(w.endedAt - w.startedAt)} · ${workoutSetCount(w)} sets · ${fmtThousands(toDisplay(workoutVolume(w), u))} ${u}`,
      '',
      ...w.exercises.map((e) => {
        const info = exerciseInfo(e.exerciseId)
        return `${info.name}\n${e.sets.map((s, i) => `  ${TYPE_TAG[s.type] ?? i + 1}. ${setText(s, info, u)}${prs.has(s.id) ? ' (PR)' : ''}`).join('\n')}`
      }),
    ].join('\n')

  return (
    <div className="flex flex-col gap-5">
      {fresh && (
        <div className="-mx-5 -mt-5 rounded-t-2xl bg-primary px-5 pb-5 pt-6 text-primary-foreground">
          <Trophy className="mb-2 size-8" />
          <div className="font-display text-3xl font-extrabold leading-tight">Workout complete</div>
          <div className="opacity-85">{prList.length ? `${prList.length} new personal record${prList.length > 1 ? 's' : ''}` : 'Logged and saved'}</div>
          <CoolDown muscles={w.exercises.map((e) => exerciseInfo(e.exerciseId).muscle)} />
        </div>
      )}
      <DialogHeader>
        <DialogTitle className="text-2xl">{w.name}</DialogTitle>
        <DialogDescription>{fmtDate(w.startedAt, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · {new Date(w.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          ['Time', fmtMinutes(w.endedAt - w.startedAt)],
          ['Sets', String(workoutSetCount(w))],
          [u, fmtThousands(toDisplay(workoutVolume(w), u))],
          ['PRs', String(prList.length)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg bg-secondary px-1 py-3">
            <div className="font-display text-xl font-extrabold">{v}</div>
            <div className="text-xs text-muted-foreground">{l}</div>
          </div>
        ))}
      </div>

      {prList.length > 0 && (
        <div className="space-y-1.5 rounded-xl bg-primary/10 p-3">
          {prList.map(({ e, s, kinds }) => (
            <div key={s.id} className="flex items-center gap-2 text-sm">
              <Trophy className="size-4 shrink-0 text-primary" />
              <span className="font-semibold">{exerciseInfo(e.exerciseId).name}</span>
              <span className="text-muted-foreground">{kinds.map((k) => PR_LABEL[k]).join(', ')} · {setText(s, exerciseInfo(e.exerciseId), u)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {w.exercises.map((e) => {
          const info = exerciseInfo(e.exerciseId)
          let n = 0
          return (
            <div key={e.id} className="rounded-lg bg-secondary/60 p-3">
              <button className="mb-1.5 font-semibold text-primary outline-none hover:underline focus-visible:underline" onClick={() => openSheet({ kind: 'exercise', id: e.exerciseId })}>
                {info.name}
              </button>
              {e.note.trim() && <p className="mb-1.5 text-sm text-muted-foreground">{e.note}</p>}
              <div className="space-y-1">
                {e.sets.map((s) => (
                  <div key={s.id} className="flex items-center gap-3 text-sm tabular-nums">
                    <span className={cn('w-5 text-center font-bold', s.type === 'warmup' ? 'text-amber-400' : s.type === 'drop' ? 'text-sky-400' : s.type === 'failure' ? 'text-red-400' : 'text-muted-foreground')}>
                      {TYPE_TAG[s.type] ?? ++n}
                    </span>
                    <span className="flex-1">{setText(s, info, u)}{s.rpe ? <span className="text-muted-foreground"> @ RPE {s.rpe}</span> : null}</span>
                    {prs.has(s.id) && <span className="flex items-center gap-1 text-xs font-bold text-primary"><Trophy className="size-3.5" /> PR</span>}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {w.notes.trim() && <p className="rounded-lg bg-secondary/60 p-3 text-sm">{w.notes}</p>}

      <div className="grid grid-cols-2 gap-2">
        <Button
          size="lg"
          disabled={!!active}
          onClick={() => {
            startWorkout({ copyOf: w })
            closeSheet()
            navigate('workout')
          }}
        >
          <Play className="size-4" /> Repeat
        </Button>
        <Button size="lg" variant="secondary" onClick={() => { saveWorkoutAsRoutine(w); toast({ title: 'Saved as a routine', body: 'Find it on the Home tab' }) }}>
          <Save className="size-4" /> Save routine
        </Button>
        <Button variant="secondary" onClick={() => { setEditing(w.id); closeSheet(); navigate('workout') }}>
          <Pencil className="size-4" /> Edit
        </Button>
        <Button
          variant="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text())
              toast({ title: 'Copied', body: 'Paste it into a message or your notes' })
            } catch {
              toast({ title: 'Couldn’t copy here' })
            }
          }}
        >
          <Copy className="size-4" /> Copy as text
        </Button>
      </div>
      {active && <p className="-mt-3 text-center text-xs text-muted-foreground">Finish your current workout to repeat this one.</p>}
      {confirmDelete ? (
        <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3">
          <span className="flex-1 text-sm">Delete this workout for good?</span>
          <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button variant="destructive" size="sm" onClick={() => { deleteWorkout(w.id); closeSheet() }}>Delete</Button>
        </div>
      ) : (
        <Button variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="size-4" /> Delete workout
        </Button>
      )}
    </div>
  )
}

export function WorkoutCard({ w, onClick }: { w: Workout; onClick: () => void }) {
  const { settings } = useApp()
  const { prs } = useAnalysis()
  const u = settings.unit
  const prCount = w.exercises.reduce((n, e) => n + e.sets.filter((s) => prs.has(s.id)).length, 0)
  return (
    <button onClick={onClick} className="w-full rounded-2xl bg-card p-4 text-left outline-none transition-colors hover:bg-card/80 focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted-foreground">{fmtDate(w.startedAt)}</div>
          <div className="truncate text-[17px] font-semibold">{w.name}</div>
        </div>
        {prCount > 0 && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
            <Trophy className="size-3.5" /> {prCount} PR{prCount > 1 ? 's' : ''}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><Clock className="size-4" />{fmtMinutes(w.endedAt - w.startedAt)}</span>
        <span className="inline-flex items-center gap-1.5"><Dumbbell className="size-4" />{fmtThousands(toDisplay(workoutVolume(w), u))} {u}</span>
        <span>{workoutSetCount(w)} set{workoutSetCount(w) === 1 ? '' : 's'}</span>
      </div>
      <div className="mt-2.5 space-y-0.5 text-sm">
        {w.exercises.slice(0, 4).map((e) => {
          const info = exerciseInfo(e.exerciseId)
          const work = e.sets.filter((s) => s.type !== 'warmup')
          const best = [...work].sort((a, b) => e1rm(b.weight ?? 0, b.reps ?? 0) - e1rm(a.weight ?? 0, a.reps ?? 0) || (b.reps ?? 0) - (a.reps ?? 0) || (b.seconds ?? 0) - (a.seconds ?? 0))[0]
          return (
            <div key={e.id} className="flex justify-between gap-3">
              <span className="truncate">{work.length} × {info.name}</span>
              {best && <span className="shrink-0 tabular-nums text-muted-foreground">{setText(best, info, u)}</span>}
            </div>
          )
        })}
        {w.exercises.length > 4 && <div className="text-muted-foreground">+{w.exercises.length - 4} more</div>}
      </div>
    </button>
  )
}

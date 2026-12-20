import { useState } from 'react'
import { ArrowDown, ArrowUp, Link2, Minus, Play, Plus, Share2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ExercisePicker } from '@/components/ExercisePicker'
import { deleteRoutine, routineExercise, saveRoutine, startWorkout } from '@/lib/actions'
import { navigate } from '@/lib/route'
import { closeSheet, openSheet } from '@/lib/sheets'
import { exerciseInfo, getDoc, useApp } from '@/lib/store'
import { toast } from '@/lib/toast'
import type { Routine, RoutineExercise } from '@/lib/types'
import { fmtClock, uid } from '@/lib/units'
import { cn } from '@/lib/utils'

const RESTS = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300]

export function RoutineEditor({ routine }: { routine: Routine }) {
  const { active } = useApp()
  const isNew = !getDoc(routine.id) || getDoc(routine.id)?.deleted
  const [r, setR] = useState<Routine>(() => structuredClone(routine))
  const [picker, setPicker] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const edit = (i: number, fn: (e: RoutineExercise) => void) =>
    setR((cur) => {
      const next = structuredClone(cur)
      fn(next.exercises[i])
      return next
    })
  const move = (i: number, d: -1 | 1) =>
    setR((cur) => {
      const next = structuredClone(cur)
      next.exercises.splice(i + d, 0, ...next.exercises.splice(i, 1))
      return next
    })

  function save() {
    const saved = saveRoutine({ ...r, name: r.name.trim() || 'My routine' })
    toast({ title: isNew ? 'Routine created' : 'Routine saved' })
    return saved
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{isNew ? 'New routine' : 'Edit routine'}</DialogTitle>
        <DialogDescription>Plan sets and target reps. Weights fill in from your last session.</DialogDescription>
      </DialogHeader>
      <Input id="routine-name" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Routine name, e.g. Push day" aria-label="Routine name" className="h-12 text-lg font-semibold" />

      <div className="space-y-2">
        {r.exercises.map((e, i) => {
          const info = exerciseInfo(e.exerciseId)
          const work = e.sets.filter((s) => s.type !== 'warmup')
          const reps = work[0]?.reps ?? null
          const secs = work[0]?.seconds ?? null
          const ss = e.supersetId && (r.exercises[i - 1]?.supersetId === e.supersetId || r.exercises[i + 1]?.supersetId === e.supersetId)
          return (
            <div key={e.id} className={cn('rounded-xl bg-secondary/70 p-3', ss && 'border-l-4 border-primary')}>
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{info.name}</div>
                  <div className="text-xs text-muted-foreground">{info.muscle}{ss ? ' · superset' : ''}</div>
                </div>
                <Button variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Move down" disabled={i === r.exercises.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Remove ${info.name}`} className="text-muted-foreground" onClick={() => setR({ ...r, exercises: r.exercises.filter((x) => x.id !== e.id) })}><Trash2 className="size-4" /></Button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Stepper
                  label="Sets"
                  value={work.length}
                  onChange={(n) =>
                    edit(i, (x) => {
                      const warm = x.sets.filter((s) => s.type === 'warmup')
                      const ws = x.sets.filter((s) => s.type !== 'warmup')
                      const tpl = ws.at(-1) ?? { type: 'normal' as const, weight: null, reps: 10, seconds: null }
                      x.sets = [...warm, ...Array.from({ length: Math.max(1, n) }, (_, k) => ws[k] ?? { ...tpl, type: 'normal' as const })]
                    })
                  }
                />
                {info.type !== 'time' ? (
                  <Stepper label="Reps" value={reps ?? 0} onChange={(n) => edit(i, (x) => x.sets.forEach((s) => s.type !== 'warmup' && (s.reps = Math.max(1, n))))} />
                ) : (
                  <Stepper label="Secs" value={secs ?? 0} step={15} onChange={(n) => edit(i, (x) => x.sets.forEach((s) => s.type !== 'warmup' && (s.seconds = Math.max(5, n))))} />
                )}
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  Rest
                  <select
                    value={e.restSec}
                    onChange={(ev) => edit(i, (x) => void (x.restSec = Number(ev.target.value)))}
                    className="h-10 rounded-md bg-background px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Rest for ${info.name}`}
                  >
                    {RESTS.map((s) => <option key={s} value={s}>{s ? fmtClock(s) : 'Off'}</option>)}
                  </select>
                </label>
                {i < r.exercises.length - 1 && (
                  <button
                    onClick={() =>
                      setR((cur) => {
                        const next = structuredClone(cur)
                        const a = next.exercises[i]
                        const b = next.exercises[i + 1]
                        if (a.supersetId && a.supersetId === b.supersetId) b.supersetId = null
                        else b.supersetId = a.supersetId = a.supersetId ?? uid('ss')
                        return next
                      })
                    }
                    className="flex h-10 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Link2 className="size-4" /> {e.supersetId && e.supersetId === r.exercises[i + 1].supersetId ? 'Unlink next' : 'Superset with next'}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <Button variant="secondary" size="lg" onClick={() => setPicker(true)}><Plus className="size-5" /> Add exercises</Button>

      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" variant="secondary" disabled={!r.exercises.length} onClick={() => { save(); closeSheet() }}>Save</Button>
        <Button
          size="lg"
          disabled={!r.exercises.length || !!active}
          onClick={() => {
            const saved = save()
            startWorkout({ routine: saved })
            closeSheet()
            navigate('workout')
          }}
        >
          <Play className="size-4" /> Save & start
        </Button>
      </div>
      {r.exercises.length > 0 && (
        <Button variant="secondary" onClick={() => openSheet({ kind: 'share', target: { type: 'routine', routine: { ...r, name: r.name.trim() || 'My routine' } } })}>
          <Share2 className="size-4" /> Share routine
        </Button>
      )}
      {!isNew && (confirmDelete ? (
        <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3">
          <span className="flex-1 text-sm">Delete this routine? Past workouts stay.</span>
          <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button variant="destructive" size="sm" onClick={() => { deleteRoutine(r.id); closeSheet() }}>Delete</Button>
        </div>
      ) : (
        <Button variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /> Delete routine</Button>
      ))}

      <ExercisePicker open={picker} onOpenChange={setPicker} onPick={(ids) => setR((cur) => ({ ...cur, exercises: [...cur.exercises, ...ids.map((id) => routineExercise(id))] }))} />
    </div>
  )
}

function Stepper({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Button variant="ghost" size="icon" className="size-10 bg-background" aria-label={`Fewer ${label.toLowerCase()}`} onClick={() => onChange(value - step)}><Minus className="size-4" /></Button>
      <span className="w-8 text-center font-semibold tabular-nums">{label === 'Secs' ? fmtClock(value) : value}</span>
      <Button variant="ghost" size="icon" className="size-10 bg-background" aria-label={`More ${label.toLowerCase()}`} onClick={() => onChange(value + step)}><Plus className="size-4" /></Button>
    </div>
  )
}

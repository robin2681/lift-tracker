import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown, ArrowUp, Check, ChevronDown, Delete, Disc3, Ellipsis, Flame, History, Link2, Link2Off, NotebookPen, Plus,
  PersonStanding, Play, PlayCircle, Repeat2, Sparkles, Timer, Trash2, Trophy, X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { ExercisePicker } from '@/components/ExercisePicker'
import {
  addExercises, addSet, discardWorkout, finishWorkout, newExercise, routineChanged, updateSet, updateWorkout,
} from '@/lib/actions'
import { useAnalysis, useNow } from '@/lib/hooks'
import { routineForMuscles, routineMinutes } from '@/lib/mobility'
import { playRoutine } from '@/lib/player'
import { navigate } from '@/lib/route'
import { openSheet } from '@/lib/sheets'
import { livePRs, PR_LABEL, suggest, warmupSets, workoutVolume, type PRKind } from '@/lib/stats'
import { exerciseInfo, getDoc, getState, useApp } from '@/lib/store'
import { adjustRest, keepAwake, startRest, stopRest, unlockAudio, useRest } from '@/lib/timer'
import { setEditing, toast, useEditing } from '@/lib/toast'
import type { ExerciseInfo, Routine, SetEntry, SetType, Settings, Workout, WorkoutExercise } from '@/lib/types'
import { fmt, fmtClock, fmtDate, fmtMinutes, fmtThousands, fmtW, fromDisplay, increment, toDisplay, uid } from '@/lib/units'
import { cn } from '@/lib/utils'

type Field = 'weight' | 'reps' | 'seconds' | 'rpe'
type Target = { exId: string; setId: string; field: Field }
type Confirm = { title: string; body?: string; action: string; run: () => void }

const fieldsFor = (info: ExerciseInfo, s: Settings): Field[] =>
  info.type === 'time' ? ['seconds'] : info.type === 'bodyweight' ? ['reps', ...(s.showRpe ? ['rpe' as Field] : [])] : ['weight', 'reps', ...(s.showRpe ? ['rpe' as Field] : [])]

const missing = (info: ExerciseInfo, s: SetEntry): Field | null =>
  info.type === 'time' ? (s.seconds ? null : 'seconds') : info.type === 'bodyweight' ? (s.reps ? null : 'reps') : s.weight == null ? 'weight' : s.reps ? null : 'reps'

export default function WorkoutScreen() {
  const { active, settings, workouts } = useApp()
  const editId = useEditing()
  const editing = editId ? getDoc<Workout>(editId) : undefined
  const workout = editing && !editing.deleted ? editing : active
  const isEdit = !!(editing && !editing.deleted)

  const [target, setTarget] = useState<Target | null>(null)
  const [picker, setPicker] = useState<null | { replace?: string }>(null)
  const [finishing, setFinishing] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [restFor, setRestFor] = useState<string | null>(null)
  const [setMenuFor, setSetMenuFor] = useState<{ exId: string; setId: string } | null>(null)
  const [notesOpen, setNotesOpen] = useState<string[]>([])
  const rest = useRest()
  const { records } = useAnalysis()

  useEffect(() => {
    if (!workout) navigate(isEdit ? 'history' : 'home')
  }, [workout, isEdit])

  useEffect(() => {
    if (!settings.keepAwake || isEdit) return
    keepAwake(true)
    const vis = () => document.visibilityState === 'visible' && keepAwake(true)
    document.addEventListener('visibilitychange', vis)
    return () => {
      document.removeEventListener('visibilitychange', vis)
      keepAwake(false)
    }
  }, [settings.keepAwake, isEdit])

  // Celebrate a new PR the moment a set earns it.
  const prs = useMemo(() => (workout ? livePRs(workout, records, (id) => exerciseInfo(id).type) : new Map<string, PRKind[]>()), [workout, records])
  const seen = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!workout) return
    const keys = new Set([...prs.entries()].flatMap(([id, ks]) => ks.map((k) => `${id}:${k}`)))
    if (seen.current && !isEdit) {
      for (const [setId, kinds] of prs) {
        const fresh = kinds.filter((k) => !seen.current!.has(`${setId}:${k}`))
        if (!fresh.length) continue
        const ex = workout.exercises.find((e) => e.sets.some((s) => s.id === setId))
        if (ex) toast({ tone: 'pr', title: `New PR · ${exerciseInfo(ex.exerciseId).name}`, body: fresh.map((k) => PR_LABEL[k]).join(' · ') })
      }
    }
    seen.current = keys
  }, [prs, workout, isEdit])

  if (!workout) return null
  const wid = workout.id

  function toggleDone(ex: WorkoutExercise, s: SetEntry) {
    const info = exerciseInfo(ex.exerciseId)
    if (!s.done) {
      const need = missing(info, s)
      if (need) return setTarget({ exId: ex.id, setId: s.id, field: need })
      unlockAudio()
      navigator.vibrate?.(12)
    }
    setTarget(null)
    updateSet(wid, ex.id, s.id, { done: !s.done, doneAt: s.done ? 0 : Date.now() })
    if (!s.done && !isEdit && settings.autoRest) {
      const idx = ex.sets.findIndex((x) => x.id === s.id)
      const nextIsDrop = ex.sets[idx + 1]?.type === 'drop'
      const exIdx = workout!.exercises.findIndex((e) => e.id === ex.id)
      const midSuperset = !!ex.supersetId && workout!.exercises[exIdx + 1]?.supersetId === ex.supersetId
      if (!nextIsDrop && !midSuperset && ex.restSec > 0) startRest(ex.restSec, info.name)
    }
  }

  const groups = workout.exercises
  const keypadOpen = !!target

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col">
      <Header workout={workout} isEdit={isEdit} onFinish={() => (isEdit ? finishEdit(workout) : setFinishing(true))} />

      <main
        className="flex-1 space-y-3 px-3 pt-3"
        style={{ paddingBottom: keypadOpen ? 380 : rest ? 120 : 'max(32px, env(safe-area-inset-bottom))' }}
        onClick={(e) => {
          if (target && !(e.target as HTMLElement).closest('[data-cell]')) setTarget(null)
        }}
      >
        {groups.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
            <p className="font-display text-xl font-bold">Add your first exercise</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
              Numbers from last time fill in automatically, so most sets take one tap on the check.
            </p>
          </div>
        )}

        {!isEdit && groups.length > 0 && !workout.exercises.some((e) => e.sets.some((x) => x.done)) && <WarmUpChip workout={workout} />}

        {groups.map((ex, i) => {
          const inSS = !!ex.supersetId
          const firstOfSS = inSS && groups[i - 1]?.supersetId !== ex.supersetId
          const lastOfSS = inSS && groups[i + 1]?.supersetId !== ex.supersetId
          return (
            <ExerciseCard
              key={ex.id}
              workout={workout}
              ex={ex}
              settings={settings}
              workouts={workouts}
              prs={prs}
              target={target}
              superset={inSS ? { first: firstOfSS, last: lastOfSS } : null}
              onTarget={setTarget}
              onToggle={(s) => toggleDone(ex, s)}
              onMenu={() => setMenu(ex.id)}
              onRest={() => setRestFor(ex.id)}
              onSetMenu={(setId) => setSetMenuFor({ exId: ex.id, setId })}
              isEdit={isEdit}
              noteOpen={notesOpen.includes(ex.id)}
            />
          )
        })}

        <Button size="lg" variant="secondary" className="w-full" onClick={() => setPicker({})}>
          <Plus className="size-5" /> Add exercises
        </Button>

        <WorkoutNotes workout={workout} />

        {!isEdit && (
          <Button
            variant="ghost"
            className="w-full text-destructive hover:text-destructive"
            onClick={() =>
              setConfirm({
                title: 'Discard this workout?',
                body: 'Everything logged in this session will be deleted.',
                action: 'Discard workout',
                run: () => {
                  discardWorkout(wid)
                  stopRest()
                  navigate('home')
                },
              })
            }
          >
            Discard workout
          </Button>
        )}
      </main>

      {target && (
        <Keypad
          workout={workout}
          target={target}
          settings={settings}
          onTarget={setTarget}
          onLog={(ex, s) => toggleDone(ex, s)}
        />
      )}
      {!target && rest && <RestBar />}

      <ExercisePicker
        open={!!picker}
        onOpenChange={(o) => !o && setPicker(null)}
        multi={!picker?.replace}
        title={picker?.replace ? 'Replace exercise' : 'Add exercises'}
        onPick={(ids) => {
          if (picker?.replace) {
            const rid = picker.replace
            updateWorkout(wid, (w) => {
              const i = w.exercises.findIndex((e) => e.id === rid)
              if (i >= 0) w.exercises[i] = { ...newExercise(ids[0]), supersetId: w.exercises[i].supersetId, restSec: w.exercises[i].restSec }
            })
          } else addExercises(wid, ids)
        }}
      />
      <FinishDialog open={finishing} onOpenChange={setFinishing} workout={workout} prs={prs} />
      <ExerciseMenu workout={workout} exId={menu} onClose={() => setMenu(null)} onReplace={(id) => setPicker({ replace: id })} onConfirm={setConfirm} onNote={(id) => setNotesOpen((n) => [...n, id])} />
      <RestPicker workout={workout} exId={restFor} onClose={() => setRestFor(null)} />
      <SetMenu workout={workout} sel={setMenuFor} onClose={() => setSetMenuFor(null)} />
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
    </div>
  )
}

function WarmUpChip({ workout }: { workout: Workout }) {
  const r = routineForMuscles(workout.exercises.map((e) => exerciseInfo(e.exerciseId).muscle), 'warmup')
  return (
    <button
      onClick={() => playRoutine(r.id)}
      className="flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <PersonStanding className="size-5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Warm up first</span>
        <span className="block truncate text-sm text-muted-foreground">{r.name} · {routineMinutes(r)} min, guided</span>
      </span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Play className="ml-0.5 size-4 fill-current" /></span>
    </button>
  )
}

function finishEdit(w: Workout) {
  // Leaving edit mode: unticked sets don't count in a finished workout.
  const kept = w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length)
  if (kept.length) updateWorkout(w.id, (d) => void (d.exercises = kept))
  setEditing(null)
  navigate('history')
  openSheet({ kind: 'workout', id: w.id })
}

/* ---------- header ---------- */

function Header({ workout, isEdit, onFinish }: { workout: Workout; isEdit: boolean; onFinish: () => void }) {
  const now = useNow()
  const [name, setName] = useState(workout.name)
  useEffect(() => setName(workout.name), [workout.name])
  const sets = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 px-3 pb-2.5 pt-[max(10px,env(safe-area-inset-top))] backdrop-blur">
      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label={isEdit ? 'Back to history' : 'Minimise workout'}
          onClick={() => {
            if (isEdit) {
              setEditing(null)
              navigate('history')
            } else navigate('home')
          }}
        >
          <ChevronDown className="size-6" />
        </Button>
        <div className="flex-1">
          <input
            id="workout-name"
            aria-label="Workout name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== workout.name && updateWorkout(workout.id, (w) => void (w.name = name.trim()))}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="w-full rounded-md bg-transparent px-1 font-display text-lg font-bold outline-none focus-visible:bg-secondary"
          />
          <div className="flex gap-3 px-1 text-sm text-muted-foreground">
            {isEdit ? (
              <span>Editing · {fmtDate(workout.startedAt)}</span>
            ) : (
              <span className="tabular-nums text-foreground">{fmtClock((now - workout.startedAt) / 1000)}</span>
            )}
            <span>{sets} set{sets === 1 ? '' : 's'}</span>
            <span>{fmtThousands(toDisplay(workoutVolume(workout), getState().settings.unit))} {getState().settings.unit}</span>
          </div>
        </div>
        <Button onClick={onFinish} className="px-5">{isEdit ? 'Done' : 'Finish'}</Button>
      </div>
    </header>
  )
}

/* ---------- exercise card ---------- */

function ExerciseCard({
  workout, ex, settings, workouts, prs, target, superset, onTarget, onToggle, onMenu, onRest, onSetMenu, isEdit, noteOpen,
}: {
  workout: Workout
  ex: WorkoutExercise
  settings: Settings
  workouts: Workout[]
  prs: Map<string, PRKind[]>
  target: Target | null
  superset: { first: boolean; last: boolean } | null
  onTarget: (t: Target) => void
  onToggle: (s: SetEntry) => void
  onMenu: () => void
  onRest: () => void
  onSetMenu: (setId: string) => void
  isEdit: boolean
  noteOpen: boolean
}) {
  const info = exerciseInfo(ex.exerciseId)
  const unit = settings.unit
  const last = useMemo(() => {
    for (const w of workouts) {
      if (w.id === workout.id || w.startedAt > workout.startedAt) continue
      const e = w.exercises.find((x) => x.exerciseId === ex.exerciseId)
      if (e) return { workout: w, sets: e.sets.filter((s) => s.done) }
    }
    return null
  }, [workouts, workout.id, workout.startedAt, ex.exerciseId])
  const routine = workout.routineId ? getDoc<Routine>(workout.routineId) : undefined
  const planReps = routine?.exercises.find((r) => r.exerciseId === ex.exerciseId)?.sets.find((s) => s.type === 'normal')?.reps
  const tip = useMemo(
    () => (isEdit || ex.sets.some((s) => s.done) ? null : suggest(workouts, info, unit, workout.id, planReps)),
    [isEdit, ex.sets, workouts, info, unit, workout.id, planReps],
  )
  const cols = colsFor(info, settings)

  // Map each set to "previous": the set of the same type at the same position last time.
  const prevFor = (s: SetEntry, i: number) => {
    if (!last) return undefined
    const sameType = ex.sets.slice(0, i).filter((x) => x.type === s.type).length
    return last.sets.filter((x) => x.type === s.type)[sameType]
  }
  let normalNo = 0
  const showNote = noteOpen || !!ex.note.trim()

  return (
    <section
      className={cn(
        'rounded-2xl bg-card p-3',
        superset && 'border-l-4 border-primary',
        superset && !superset.first && '-mt-1.5 rounded-t-md',
        superset && !superset.last && 'rounded-b-md',
      )}
    >
      {superset?.first && (
        <div className="mb-1.5 flex items-center gap-1.5 pl-1 text-xs font-semibold text-primary">
          <Link2 className="size-3.5" /> Superset
        </div>
      )}
      <div className="mb-1 flex items-start gap-1">
        <button
          onClick={() => openSheet({ kind: 'exercise', id: ex.exerciseId })}
          className="min-w-0 flex-1 rounded-md px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <h2 className="truncate font-display text-lg font-bold leading-tight text-primary">{info.name}</h2>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {last ? (
              <>Last {fmtDate(last.workout.startedAt, { month: 'short', day: 'numeric' })}: <span className="text-foreground">{summarise(last.sets, info, unit)}</span></>
            ) : 'First time: set your baseline'}
          </p>
        </button>
        <button
          onClick={() => openSheet({ kind: 'form', id: ex.exerciseId })}
          aria-label={`${info.name} form and video`}
          className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PlayCircle className="size-4" />
        </button>
        <button
          onClick={onRest}
          aria-label={`Rest timer ${ex.restSec ? fmtClock(ex.restSec) : 'off'}`}
          className="mt-1 flex h-9 items-center gap-1 rounded-full bg-secondary px-2.5 text-xs font-semibold tabular-nums text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Timer className="size-3.5" /> {ex.restSec ? fmtClock(ex.restSec) : 'Off'}
        </button>
        <Button variant="ghost" size="icon" aria-label={`${info.name} options`} className="text-muted-foreground" onClick={onMenu}>
          <Ellipsis className="size-5" />
        </Button>
      </div>

      {showNote && <ExerciseNote workoutId={workout.id} ex={ex} />}

      {tip && (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-primary/10 py-1.5 pl-3 pr-1.5">
          <Sparkles className="size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-semibold leading-tight">{tip.text}</div>
            <div className="truncate text-xs text-muted-foreground">{tip.detail}</div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="text-primary"
            onClick={() =>
              updateWorkout(workout.id, (w) => {
                const e = w.exercises.find((x) => x.id === ex.id)
                e?.sets.forEach((s) => {
                  if (s.done || s.type !== 'normal') return
                  if (tip.weight != null) s.weight = tip.weight
                  if (tip.reps != null) s.reps = tip.reps
                  if (tip.seconds != null) s.seconds = tip.seconds
                })
              })
            }
          >
            Apply
          </Button>
        </div>
      )}

      <div className={cn('grid items-center gap-x-1.5 px-0.5 pb-1 text-xs font-medium text-muted-foreground', cols)}>
        <span className="text-center">Set</span>
        <span>Previous</span>
        {info.type !== 'time' && info.type === 'weight' && <span className="text-center">{unit}</span>}
        {info.type === 'bodyweight' && <span className="text-center">+{unit}</span>}
        {info.type !== 'time' && <span className="text-center">Reps</span>}
        {info.type === 'time' && <span className="text-center">Time</span>}
        {settings.showRpe && info.type !== 'time' && <span className="text-center">RPE</span>}
        <span className="sr-only">Done</span>
      </div>

      <div className="space-y-1">
        {ex.sets.map((s, i) => {
          const label = s.type === 'normal' ? String(++normalNo) : s.type === 'warmup' ? 'W' : s.type === 'drop' ? 'D' : 'F'
          const prev = prevFor(s, i)
          const pr = prs.get(s.id)
          return (
            <div key={s.id} className={cn('grid items-center gap-x-1.5 rounded-lg px-0.5 py-0.5 transition-colors', cols, s.done && 'bg-done')}>
              <button
                onClick={() => onSetMenu(s.id)}
                aria-label={`Set ${label}, ${s.type} set. Change type or delete`}
                className={cn(
                  'grid h-11 place-items-center rounded-md font-bold tabular-nums outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring',
                  s.type === 'warmup' ? 'text-amber-400' : s.type === 'drop' ? 'text-sky-400' : s.type === 'failure' ? 'text-red-400' : 'text-muted-foreground',
                )}
              >
                {label}
              </button>
              {pr && s.done ? (
                <span className="flex items-center gap-1 truncate text-xs font-bold text-primary" title={pr.map((k) => PR_LABEL[k]).join(', ')}>
                  <Trophy className="size-4 shrink-0" /> PR
                </span>
              ) : (
                <button
                  disabled={!prev}
                  onClick={() => prev && updateSet(workout.id, ex.id, s.id, { weight: prev.weight, reps: prev.reps, seconds: prev.seconds })}
                  aria-label={prev ? `Copy previous: ${summarise([prev], info, unit)}` : 'No previous set'}
                  className="h-11 truncate rounded-md px-1 text-left text-[13px] tabular-nums text-muted-foreground outline-none enabled:hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {prev ? summarise([prev], info, unit) : '—'}
                </button>
              )}
              {info.type !== 'time' && info.type !== 'bodyweight' && (
                <Cell label={`Set ${label} weight`} value={fmtW(s.weight, unit)} active={isActive(target, s.id, 'weight')} done={s.done} onClick={() => onTarget({ exId: ex.id, setId: s.id, field: 'weight' })} />
              )}
              {info.type === 'bodyweight' && (
                <Cell label={`Set ${label} added weight`} value={fmtW(s.weight, unit)} placeholder="–" active={isActive(target, s.id, 'weight')} done={s.done} onClick={() => onTarget({ exId: ex.id, setId: s.id, field: 'weight' })} />
              )}
              {info.type !== 'time' && (
                <Cell label={`Set ${label} reps`} value={s.reps == null ? '' : String(s.reps)} active={isActive(target, s.id, 'reps')} done={s.done} onClick={() => onTarget({ exId: ex.id, setId: s.id, field: 'reps' })} />
              )}
              {info.type === 'time' && (
                <Cell label={`Set ${label} time`} value={s.seconds ? fmtClock(s.seconds) : ''} placeholder="0:00" active={isActive(target, s.id, 'seconds')} done={s.done} onClick={() => onTarget({ exId: ex.id, setId: s.id, field: 'seconds' })} />
              )}
              {settings.showRpe && info.type !== 'time' && (
                <Cell label={`Set ${label} RPE`} value={s.rpe == null ? '' : fmt(s.rpe)} placeholder="–" active={isActive(target, s.id, 'rpe')} done={s.done} onClick={() => onTarget({ exId: ex.id, setId: s.id, field: 'rpe' })} />
              )}
              <CheckButton done={s.done} label={label} onClick={() => onToggle(s)} />
            </div>
          )
        })}
      </div>

      <Button variant="ghost" className="mt-1 w-full text-muted-foreground" onClick={() => addSet(workout.id, ex.id)}>
        <Plus className="size-4" /> Add set
      </Button>
    </section>
  )
}

const isActive = (t: Target | null, setId: string, f: Field) => !!t && t.setId === setId && t.field === f

function colsFor(info: ExerciseInfo, s: Settings) {
  if (info.type === 'time') return 'grid-cols-[2.25rem_minmax(0,1fr)_5.5rem_2.75rem]'
  return s.showRpe
    ? 'grid-cols-[2rem_minmax(0,1fr)_4rem_3.25rem_2.75rem_2.75rem]'
    : 'grid-cols-[2.25rem_minmax(0,1fr)_4.75rem_4rem_2.75rem]'
}

export function summarise(sets: SetEntry[], info: ExerciseInfo, unit: Settings['unit']) {
  return sets
    .map((s) =>
      info.type === 'time'
        ? fmtClock(s.seconds)
        : info.type === 'bodyweight'
          ? `${s.weight ? `+${fmtW(s.weight, unit)}×` : ''}${s.reps ?? 0}`
          : `${fmtW(s.weight, unit)}×${s.reps ?? 0}`,
    )
    .join(', ')
}

function Cell({ label, value, placeholder = '–', active, done, onClick }: { label: string; value: string; placeholder?: string; active: boolean; done: boolean; onClick: () => void }) {
  return (
    <button
      data-cell
      onClick={onClick}
      aria-label={`${label}: ${value || 'empty'}`}
      aria-pressed={active}
      className={cn(
        'h-11 w-full rounded-md border-2 text-center text-base font-semibold tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'border-primary bg-primary/15' : 'border-transparent',
        !active && (done ? 'bg-transparent' : 'bg-secondary'),
        !value && 'text-muted-foreground/50',
      )}
    >
      {value || placeholder}
    </button>
  )
}

function CheckButton({ done, label, onClick }: { done: boolean; label: string; onClick: () => void }) {
  const [pop, setPop] = useState(0)
  return (
    <button
      key={pop}
      data-cell
      onClick={() => {
        if (!done) setPop((p) => p + 1)
        onClick()
      }}
      aria-pressed={done}
      aria-label={done ? `Set ${label} done, tap to undo` : `Log set ${label}`}
      className={cn(
        'grid size-11 place-items-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
        done ? 'animate-pop bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground',
      )}
    >
      <Check className="size-6" strokeWidth={3} />
    </button>
  )
}

function ExerciseNote({ workoutId, ex }: { workoutId: string; ex: WorkoutExercise }) {
  const [text, setText] = useState(ex.note)
  useEffect(() => setText(ex.note), [ex.note])
  return (
    <textarea
      id={`note-${ex.id}`}
      aria-label="Exercise note"
      value={text}
      rows={1}
      placeholder="Note: seat height, grip, how it felt…"
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text !== ex.note && updateWorkout(workoutId, (w) => {
        const e = w.exercises.find((x) => x.id === ex.id)
        if (e) e.note = text
      })}
      className="mb-2 field-sizing-content w-full resize-none rounded-md bg-secondary/60 px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
    />
  )
}

function WorkoutNotes({ workout }: { workout: Workout }) {
  const [text, setText] = useState(workout.notes)
  useEffect(() => setText(workout.notes), [workout.notes])
  return (
    <textarea
      id="workout-notes"
      aria-label="Workout notes"
      value={text}
      rows={2}
      placeholder="Workout notes"
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text !== workout.notes && updateWorkout(workout.id, (w) => void (w.notes = text))}
      className="field-sizing-content min-h-16 w-full resize-none rounded-2xl bg-card px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
    />
  )
}

/* ---------- keypad: the fast path for typing numbers ---------- */

function Keypad({
  workout, target, settings, onTarget, onLog,
}: { workout: Workout; target: Target; settings: Settings; onTarget: (t: Target | null) => void; onLog: (ex: WorkoutExercise, s: SetEntry) => void }) {
  const ex = workout.exercises.find((e) => e.id === target.exId)
  const set = ex?.sets.find((s) => s.id === target.setId)
  const info = ex ? exerciseInfo(ex.exerciseId) : null
  const unit = settings.unit
  const rest = useRest()
  const now = useNow(500)

  const toBuf = (f: Field, s: SetEntry) => {
    if (f === 'weight') return fmtW(s.weight, unit)
    if (f === 'reps') return s.reps == null ? '' : String(s.reps)
    if (f === 'rpe') return s.rpe == null ? '' : String(s.rpe)
    if (!s.seconds) return ''
    return String(Math.floor(s.seconds / 60) * 100 + (s.seconds % 60))
  }
  const [buf, setBuf] = useState(() => (set ? toBuf(target.field, set) : ''))
  const fresh = useRef(true)
  useEffect(() => {
    if (set) setBuf(toBuf(target.field, set))
    fresh.current = true
    document.querySelector(`[aria-pressed="true"][data-cell]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.setId, target.field])

  const commit = (b: string) => {
    if (!ex || !set) return
    setBuf(b)
    const n = parseFloat(b)
    const v = b === '' || !Number.isFinite(n) ? null : n
    const ch: Partial<SetEntry> = {}
    if (target.field === 'weight') ch.weight = v == null ? null : fromDisplay(v, unit)
    if (target.field === 'reps') ch.reps = v == null ? null : Math.round(v)
    if (target.field === 'rpe') ch.rpe = v == null ? null : Math.min(10, v)
    if (target.field === 'seconds') {
      const d = b.padStart(3, '0')
      ch.seconds = b ? Number(d.slice(0, -2)) * 60 + Number(d.slice(-2)) : null
    }
    updateSet(workout.id, ex.id, set.id, ch)
  }

  const key = (k: string) => {
    const f = target.field
    const max = f === 'reps' ? 3 : f === 'seconds' ? 4 : 6
    let b = fresh.current ? '' : buf
    if (k === 'back') b = fresh.current ? '' : buf.slice(0, -1)
    else if (k === '.') {
      if (f === 'reps' || f === 'seconds' || b.includes('.')) return
      b = (b || '0') + '.'
    } else if (b.replace('.', '').length < max) b = b === '0' ? k : b + k
    fresh.current = false
    commit(b)
  }

  const step = (dir: 1 | -1) => {
    if (!set || !info) return
    const f = target.field
    let b = ''
    if (f === 'weight') b = String(Math.max(0, Math.round((toDisplay(set.weight ?? 0, unit) + dir * increment(info.equipment, unit)) * 100) / 100))
    if (f === 'reps') b = String(Math.max(0, (set.reps ?? 0) + dir))
    if (f === 'rpe') b = String(Math.min(10, Math.max(5, (set.rpe ?? 7.5) + dir * 0.5)))
    if (f === 'seconds') {
      const s = Math.max(0, (set.seconds ?? 0) + dir * 15)
      b = String(Math.floor(s / 60) * 100 + (s % 60))
    }
    fresh.current = true
    commit(b)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      if (/^[0-9]$/.test(e.key)) key(e.key)
      else if (e.key === '.' || e.key === ',') key('.')
      else if (e.key === 'Backspace') key('back')
      else if (e.key === 'Enter') next()
      else if (e.key === 'Escape') onTarget(null)
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  if (!ex || !set || !info) return null
  const fields = info.type === 'bodyweight' && target.field === 'weight' ? ['weight' as Field, ...fieldsFor(info, settings)] : fieldsFor(info, settings)
  const idx = fields.indexOf(target.field)
  const isLast = idx === fields.length - 1 || idx < 0

  function next() {
    if (!ex || !set) return
    if (!isLast) return onTarget({ ...target, field: fields[idx + 1] })
    if (!set.done) {
      const need = info && missing(info, set)
      if (need) return onTarget({ ...target, field: need })
      onLog(ex, set)
    }
    // Jump to the next unfinished set so a whole exercise can be typed in one go.
    const nextSet = ex.sets.find((s, i) => i > ex.sets.indexOf(set) && !s.done)
    if (nextSet && !getState().settings.autoRest) onTarget({ exId: ex.id, setId: nextSet.id, field: fields[0] })
    else onTarget(null)
  }

  const title = target.field === 'weight' ? (info.type === 'bodyweight' ? `Added weight · ${unit}` : `Weight · ${unit}`) : target.field === 'reps' ? 'Reps' : target.field === 'rpe' ? 'RPE (effort, 10 = max)' : 'Time · m:ss'
  const shown = target.field === 'seconds' ? (buf ? fmtClock(Number(buf.padStart(3, '0').slice(0, -2)) * 60 + Number(buf.padStart(3, '0').slice(-2))) : '0:00') : buf || '0'
  const k = (label: React.ReactNode, onClick: () => void, aria: string, cls = '', disabled = false) => (
    <button
      type="button"
      aria-label={aria}
      disabled={disabled}
      onClick={onClick}
      className={cn('grid h-[52px] place-items-center rounded-lg bg-secondary text-xl font-semibold outline-none transition-colors active:bg-border focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30', cls)}
    >
      {label}
    </button>
  )

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/98 pb-[max(10px,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-10px_rgba(0,0,0,0.6)] backdrop-blur" data-cell role="group" aria-label="Number pad">
      <div className="mx-auto max-w-xl px-3 pt-2">
        <div className="mb-2 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs text-muted-foreground">{info.name} · {title}</div>
            <div className="font-display text-2xl font-extrabold tabular-nums leading-tight">{shown}</div>
          </div>
          {rest && (
            <span className="flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-sm font-semibold tabular-nums text-primary">
              <Timer className="size-4" /> {fmtClock((rest.endsAt - now) / 1000)}
            </span>
          )}
          {target.field === 'weight' && info.equipment === 'barbell' && (
            <Button variant="secondary" size="sm" onClick={() => openSheet({ kind: 'plates', kg: set.weight ?? undefined })}>
              <Disc3 className="size-4" /> Plates
            </Button>
          )}
          <Button variant="ghost" size="icon" aria-label="Hide number pad" onClick={() => onTarget(null)}>
            <ChevronDown className="size-6" />
          </Button>
        </div>

        {target.field === 'rpe' ? (
          <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.2fr)] gap-1.5">
            <div className="col-span-3 grid grid-cols-3 gap-1.5">
              {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((r) => k(String(r), () => { fresh.current = true; commit(String(r)) }, `RPE ${r}`, set.rpe === r ? 'bg-primary text-primary-foreground' : ''))}
              {k('Clear', () => { fresh.current = true; commit('') }, 'Clear RPE', 'col-span-3 text-base')}
            </div>
            <NextKey isLast={isLast} onClick={next} tall />
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.2fr)] gap-1.5">
            {k('1', () => key('1'), '1')}{k('2', () => key('2'), '2')}{k('3', () => key('3'), '3')}
            {k('−', () => step(-1), `Minus ${target.field === 'weight' ? increment(info.equipment, unit) + ' ' + unit : target.field === 'seconds' ? '15 seconds' : '1'}`, 'text-primary')}
            {k('4', () => key('4'), '4')}{k('5', () => key('5'), '5')}{k('6', () => key('6'), '6')}
            {k('+', () => step(1), `Plus ${target.field === 'weight' ? increment(info.equipment, unit) + ' ' + unit : target.field === 'seconds' ? '15 seconds' : '1'}`, 'text-primary')}
            {k('7', () => key('7'), '7')}{k('8', () => key('8'), '8')}{k('9', () => key('9'), '9')}
            <div className="row-span-2 grid">
              <NextKey isLast={isLast} onClick={next} />
            </div>
            {k('.', () => key('.'), 'Decimal point', '', target.field === 'reps' || target.field === 'seconds')}
            {k('0', () => key('0'), '0')}
            {k(<Delete className="size-6" />, () => key('back'), 'Backspace')}
          </div>
        )}
      </div>
    </div>
  )
}

function NextKey({ isLast, onClick, tall }: { isLast: boolean; onClick: () => void; tall?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-center justify-center gap-1 rounded-lg bg-primary text-base font-bold text-primary-foreground outline-none active:bg-primary/80 focus-visible:ring-2 focus-visible:ring-white',
        tall ? 'h-full' : 'h-full min-h-[110px]',
      )}
    >
      {isLast ? <><Check className="size-6" strokeWidth={3} /> Log set</> : <>Next</>}
    </button>
  )
}

/* ---------- rest timer bar ---------- */

function RestBar() {
  const rest = useRest()
  const now = useNow(250)
  if (!rest) return null
  const left = Math.max(0, (rest.endsAt - now) / 1000)
  const pct = Math.min(100, (left / rest.total) * 100)
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]" role="timer" aria-label={`Rest ${fmtClock(left)} left`}>
      <div className="mx-auto max-w-xl px-3 pb-3">
        <div className="relative overflow-hidden rounded-2xl bg-card shadow-[0_-8px_30px_-8px_rgba(0,0,0,0.7)] ring-1 ring-border">
          <div className="absolute inset-y-0 left-0 bg-primary/20 transition-[width] duration-200 ease-linear" style={{ width: `${pct}%` }} />
          <div className="relative flex items-center gap-2 p-2 pl-4">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs text-muted-foreground">Rest{rest.label ? ` · ${rest.label}` : ''}</div>
              <div className="font-display text-3xl font-extrabold tabular-nums leading-none">{fmtClock(left)}</div>
            </div>
            <Button variant="secondary" size="sm" className="h-11 w-14" onClick={() => adjustRest(-15)} aria-label="Remove 15 seconds">−15</Button>
            <Button variant="secondary" size="sm" className="h-11 w-14" onClick={() => adjustRest(15)} aria-label="Add 15 seconds">+15</Button>
            <Button size="sm" className="h-11 px-4" onClick={stopRest}>Skip</Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- menus ---------- */

function MenuItem({ icon: Icon, children, onClick, danger }: { icon: typeof Plus; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn('flex h-13 w-full items-center gap-3 rounded-lg px-3 text-left font-medium outline-none hover:bg-secondary focus-visible:bg-secondary', danger && 'text-destructive')}
    >
      <Icon className="size-5 shrink-0" /> {children}
    </button>
  )
}

function ExerciseMenu({
  workout, exId, onClose, onReplace, onConfirm, onNote,
}: { workout: Workout; exId: string | null; onClose: () => void; onReplace: (id: string) => void; onConfirm: (c: Confirm) => void; onNote: (id: string) => void }) {
  const i = workout.exercises.findIndex((e) => e.id === exId)
  const ex = workout.exercises[i]
  const info = ex ? exerciseInfo(ex.exerciseId) : null
  const { settings } = useApp()
  const nextEx = workout.exercises[i + 1]
  const act = (fn: (w: Workout) => void) => {
    updateWorkout(workout.id, fn)
    onClose()
  }
  const firstWork = ex?.sets.find((s) => s.type !== 'warmup' && s.weight)?.weight

  return (
    <Dialog open={!!ex} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-1">
        <DialogHeader className="mb-2">
          <DialogTitle>{info?.name}</DialogTitle>
          <DialogDescription>{info?.muscle} · {info?.equipment}</DialogDescription>
        </DialogHeader>
        {ex && info && (
          <>
            <MenuItem icon={PlayCircle} onClick={() => { onClose(); openSheet({ kind: 'form', id: ex.exerciseId }) }}>How to do it & video</MenuItem>
            <MenuItem icon={History} onClick={() => { onClose(); openSheet({ kind: 'exercise', id: ex.exerciseId }) }}>History, records & charts</MenuItem>
            {info.type === 'weight' && firstWork && (
              <MenuItem
                icon={Flame}
                onClick={() =>
                  act((w) => {
                    const e = w.exercises[i]
                    const ramp = warmupSets(firstWork, info, settings.unit, settings.bar[settings.unit])
                    e.sets = [
                      ...ramp.map((r) => ({ id: uid('s'), type: 'warmup' as SetType, weight: r.weight, reps: r.reps, seconds: null, rpe: null, done: false, doneAt: 0 })),
                      ...e.sets.filter((s) => s.type !== 'warmup' || s.done),
                    ]
                  })
                }
              >
                Add warm-up sets
              </MenuItem>
            )}
            {info.equipment === 'barbell' && (
              <MenuItem icon={Disc3} onClick={() => { onClose(); openSheet({ kind: 'plates', kg: firstWork ?? undefined }) }}>Plate calculator</MenuItem>
            )}
            <MenuItem icon={NotebookPen} onClick={() => { onNote(ex.id); onClose(); setTimeout(() => document.getElementById(`note-${ex.id}`)?.focus(), 250) }}>Add a note</MenuItem>
            {ex.supersetId ? (
              <MenuItem
                icon={Link2Off}
                onClick={() =>
                  act((w) => {
                    const sid = w.exercises[i].supersetId
                    w.exercises[i].supersetId = null
                    const rest = w.exercises.filter((e) => e.supersetId === sid)
                    if (rest.length === 1) rest[0].supersetId = null
                  })
                }
              >
                Remove from superset
              </MenuItem>
            ) : nextEx ? (
              <MenuItem
                icon={Link2}
                onClick={() =>
                  act((w) => {
                    const sid = w.exercises[i + 1].supersetId ?? uid('ss')
                    w.exercises[i].supersetId = sid
                    w.exercises[i + 1].supersetId = sid
                  })
                }
              >
                Superset with {exerciseInfo(nextEx.exerciseId).name}
              </MenuItem>
            ) : null}
            {i > 0 && <MenuItem icon={ArrowUp} onClick={() => act((w) => void w.exercises.splice(i - 1, 0, ...w.exercises.splice(i, 1)))}>Move up</MenuItem>}
            {i < workout.exercises.length - 1 && <MenuItem icon={ArrowDown} onClick={() => act((w) => void w.exercises.splice(i + 1, 0, ...w.exercises.splice(i, 1)))}>Move down</MenuItem>}
            <MenuItem icon={Repeat2} onClick={() => { onClose(); onReplace(ex.id) }}>Replace exercise</MenuItem>
            <MenuItem
              icon={Trash2}
              danger
              onClick={() => {
                onClose()
                onConfirm({ title: `Remove ${info.name}?`, body: 'Its sets in this workout will be deleted.', action: 'Remove', run: () => updateWorkout(workout.id, (w) => void (w.exercises = w.exercises.filter((e) => e.id !== ex.id))) })
              }}
            >
              Remove exercise
            </MenuItem>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

const REST_OPTIONS = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300]

function RestPicker({ workout, exId, onClose }: { workout: Workout; exId: string | null; onClose: () => void }) {
  const ex = workout.exercises.find((e) => e.id === exId)
  return (
    <Dialog open={!!ex} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rest timer</DialogTitle>
          <DialogDescription>Starts by itself when you log a set of {ex ? exerciseInfo(ex.exerciseId).name : ''}.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-5 gap-2">
          {REST_OPTIONS.map((s) => (
            <button
              key={s}
              onClick={() => {
                updateWorkout(workout.id, (w) => {
                  const e = w.exercises.find((x) => x.id === exId)
                  if (e) e.restSec = s
                })
                onClose()
              }}
              className={cn(
                'h-12 rounded-lg text-sm font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring',
                ex?.restSec === s ? 'bg-primary text-primary-foreground' : 'bg-secondary',
              )}
            >
              {s ? fmtClock(s) : 'Off'}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

const SET_TYPES: { type: SetType; letter: string; name: string; hint: string; cls: string }[] = [
  { type: 'normal', letter: '1', name: 'Working set', hint: 'Counts toward volume and records', cls: 'text-foreground' },
  { type: 'warmup', letter: 'W', name: 'Warm-up', hint: 'Not counted in volume or PRs', cls: 'text-amber-400' },
  { type: 'drop', letter: 'D', name: 'Drop set', hint: 'Lighter set straight after, no rest', cls: 'text-sky-400' },
  { type: 'failure', letter: 'F', name: 'To failure', hint: 'Taken to the last possible rep', cls: 'text-red-400' },
]

function SetMenu({ workout, sel, onClose }: { workout: Workout; sel: { exId: string; setId: string } | null; onClose: () => void }) {
  const ex = workout.exercises.find((e) => e.id === sel?.exId)
  const set = ex?.sets.find((s) => s.id === sel?.setId)
  return (
    <Dialog open={!!set} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-1">
        <DialogHeader className="mb-2">
          <DialogTitle>Set type</DialogTitle>
          <DialogDescription className="sr-only">Choose the set type or delete the set</DialogDescription>
        </DialogHeader>
        {set && ex && (
          <>
            {SET_TYPES.map((t) => (
              <button
                key={t.type}
                onClick={() => { updateSet(workout.id, ex.id, set.id, { type: t.type }); onClose() }}
                aria-pressed={set.type === t.type}
                className={cn('flex min-h-14 w-full items-center gap-3 rounded-lg px-3 text-left outline-none hover:bg-secondary focus-visible:bg-secondary', set.type === t.type && 'bg-secondary')}
              >
                <span className={cn('grid size-9 place-items-center rounded-md bg-background font-bold', t.cls)}>{t.letter}</span>
                <span className="flex-1">
                  <span className="block font-medium">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">{t.hint}</span>
                </span>
                {set.type === t.type && <Check className="size-5 text-primary" />}
              </button>
            ))}
            <MenuItem
              icon={X}
              danger
              onClick={() => {
                updateWorkout(workout.id, (w) => {
                  const e = w.exercises.find((x) => x.id === ex.id)
                  if (e) e.sets = e.sets.filter((s) => s.id !== set.id)
                })
                onClose()
              }}
            >
              Delete set
            </MenuItem>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/* ---------- finish ---------- */

function FinishDialog({ open, onOpenChange, workout, prs }: { open: boolean; onOpenChange: (o: boolean) => void; workout: Workout; prs: Map<string, PRKind[]> }) {
  const { settings } = useApp()
  const [updateRoutine, setUpdateRoutine] = useState(false)
  const [saveRoutine, setSaveRoutine] = useState(false)
  useEffect(() => {
    if (open) {
      setUpdateRoutine(false)
      setSaveRoutine(false)
    }
  }, [open])
  const all = workout.exercises.flatMap((e) => e.sets)
  const done = all.filter((s) => s.done)
  const skipped = all.length - done.length
  const changed = open && routineChanged(workout)
  const routine = workout.routineId ? getDoc<Routine>(workout.routineId) : undefined
  const prCount = [...prs.keys()].filter((id) => done.some((s) => s.id === id)).length

  function finish() {
    const id = finishWorkout(workout.id, { updateRoutine: changed && updateRoutine, saveAsRoutine: !workout.routineId && saveRoutine })
    stopRest()
    onOpenChange(false)
    navigate('home')
    if (id) openSheet({ kind: 'workout', id })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{done.length ? 'Finish workout?' : 'No sets logged yet'}</DialogTitle>
          <DialogDescription>
            {done.length
              ? skipped ? `${skipped} unticked set${skipped === 1 ? '' : 's'} won’t be saved.` : 'Every set is ticked. Nice work.'
              : 'Tick at least one set, or finishing will discard this workout.'}
          </DialogDescription>
        </DialogHeader>
        {done.length > 0 && (
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              ['Time', fmtMinutes(Date.now() - workout.startedAt)],
              ['Sets', String(done.length)],
              [settings.unit, fmtThousands(toDisplay(workoutVolume(workout), settings.unit))],
              ['PRs', String(prCount)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-lg bg-secondary px-1 py-3">
                <div className="font-display text-xl font-extrabold">{v}</div>
                <div className="text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
        )}
        {done.length > 0 && changed && routine && (
          <label className="flex items-center gap-3 rounded-lg bg-secondary p-3">
            <span className="flex-1 text-sm">Update the <b>{routine.name}</b> routine with today’s exercises and sets</span>
            <Switch id="update-routine" label="Update routine" checked={updateRoutine} onChange={setUpdateRoutine} />
          </label>
        )}
        {done.length > 0 && !workout.routineId && (
          <label className="flex items-center gap-3 rounded-lg bg-secondary p-3">
            <span className="flex-1 text-sm">Save as a routine so you can repeat it in one tap</span>
            <Switch id="save-routine" label="Save as routine" checked={saveRoutine} onChange={setSaveRoutine} />
          </label>
        )}
        <DialogFooter>
          <Button variant="secondary" size="lg" onClick={() => onOpenChange(false)}>Keep going</Button>
          <Button size="lg" variant={done.length ? 'default' : 'destructive'} onClick={finish}>
            {done.length ? 'Finish & save' : 'Discard workout'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ConfirmDialog({ confirm, onClose }: { confirm: Confirm | null; onClose: () => void }) {
  return (
    <Dialog open={!!confirm} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{confirm?.title}</DialogTitle>
          <DialogDescription className={confirm?.body ? '' : 'sr-only'}>{confirm?.body ?? confirm?.title}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" size="lg" onClick={onClose}>Cancel</Button>
          <Button size="lg" variant="destructive" onClick={() => { confirm?.run(); onClose() }}>{confirm?.action}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

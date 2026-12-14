import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronDown, Plus, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  addExercise, addSet, createExercise, db, deleteSet, discardWorkout, finishWorkout, fmtDate, fmtDuration,
  fmtDurationShort, fmtNum, getActiveWorkout, getLastSession, MUSCLES, removeEntry, UNIT, updateSet, volume,
  type Entry, type WorkSet, type Workout,
} from '@/lib/db'
import { navigate, useNow } from '@/lib/route'
import { cn } from '@/lib/utils'

type Confirm = { title: string; body?: string; action: string; destructive?: boolean; run: () => void | Promise<unknown> }

export default function WorkoutScreen() {
  // undefined = loading, null = no workout in progress
  const workout = useLiveQuery(async () => (await getActiveWorkout()) ?? null)
  const entries = useLiveQuery(
    () => (workout ? db.entries.where('workoutId').equals(workout.id).sortBy('position') : []),
    [workout?.id],
  )
  const [picker, setPicker] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)

  useEffect(() => {
    if (workout === null) navigate('home')
  }, [workout])

  if (!workout) return null

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col">
      <WorkoutHeader workout={workout} onFinish={() => setFinishing(true)} />

      <main className="flex-1 space-y-4 px-3 pb-[max(32px,env(safe-area-inset-bottom))] pt-4">
        {entries?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
            <p className="font-display text-xl font-bold">Add your first exercise</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
              Numbers from your last session fill in automatically, so logging a set is one tap on ✓.
            </p>
          </div>
        )}

        {entries?.map((e) => <EntryCard key={e.id} entry={e} onConfirm={setConfirm} />)}

        <Button size="lg" variant="secondary" className="w-full" onClick={() => setPicker(true)}>
          <Plus className="size-5" /> Add exercise
        </Button>
        <Button
          variant="ghost"
          className="w-full text-destructive hover:text-destructive"
          onClick={() =>
            setConfirm({
              title: 'Discard this workout?',
              body: 'Everything logged in this session will be deleted.',
              action: 'Discard workout',
              destructive: true,
              run: async () => {
                await discardWorkout(workout.id)
                navigate('home')
              },
            })
          }
        >
          Discard workout
        </Button>
      </main>

      <ExercisePicker open={picker} onOpenChange={setPicker} workoutId={workout.id} />
      <FinishDialog open={finishing} onOpenChange={setFinishing} workout={workout} />
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
    </div>
  )
}

/* ---------- header ---------- */

function WorkoutHeader({ workout, onFinish }: { workout: Workout; onFinish: () => void }) {
  const now = useNow()
  const [name, setName] = useState(workout.name)
  useEffect(() => setName(workout.name), [workout.name])

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 px-3 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Minimise workout" onClick={() => navigate('home')}>
          <ChevronDown className="size-6" />
        </Button>
        <div className="flex-1">
          <input
            id="workout-name"
            aria-label="Workout name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => db.workouts.update(workout.id, { name: name.trim() || workout.name })}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="w-full rounded-md bg-transparent px-1 font-display text-lg font-bold outline-none focus-visible:bg-secondary"
          />
          <div className="px-1 text-sm tabular-nums text-muted-foreground">{fmtDuration(now - workout.startedAt)}</div>
        </div>
        <Button onClick={onFinish} className="px-5">Finish</Button>
      </div>
    </header>
  )
}

/* ---------- one exercise ---------- */

function EntryCard({ entry, onConfirm }: { entry: Entry; onConfirm: (c: Confirm) => void }) {
  const exercise = useLiveQuery(() => db.exercises.get(entry.exerciseId), [entry.exerciseId])
  const sets = useLiveQuery(() => db.sets.where('entryId').equals(entry.id).sortBy('position'), [entry.id])
  const last = useLiveQuery(() => getLastSession(entry.exerciseId, entry.workoutId), [entry.exerciseId, entry.workoutId])

  return (
    <section className="rounded-2xl bg-card p-3">
      <div className="mb-2 flex items-start gap-2 pl-1">
        <div className="flex-1 pt-1.5">
          <h2 className="font-display text-lg font-bold leading-tight text-primary">{exercise?.name}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {last
              ? <>Last · {fmtDate(last.workout.startedAt, { month: 'short', day: 'numeric' })}: <span className="text-foreground">{last.sets.map((s) => `${fmtNum(s.weight)}×${fmtNum(s.reps)}`).join(', ')}</span></>
              : 'First time — set your baseline'}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${exercise?.name ?? 'exercise'}`}
          className="text-muted-foreground"
          onClick={() =>
            onConfirm({
              title: `Remove ${exercise?.name}?`,
              body: 'Its sets in this workout will be deleted.',
              action: 'Remove',
              destructive: true,
              run: () => removeEntry(entry.id),
            })
          }
        >
          <Trash2 className="size-5" />
        </Button>
      </div>

      <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_4.75rem_4rem_2.75rem] items-center gap-x-1.5 px-1 pb-1 text-xs font-medium text-muted-foreground">
        <span className="text-center">Set</span>
        <span>Previous</span>
        <span className="text-center">{UNIT}</span>
        <span className="text-center">Reps</span>
        <span className="sr-only">Done</span>
      </div>

      <div className="space-y-1">
        {sets?.map((s, i) => (
          <SetRow
            key={s.id}
            set={s}
            index={i}
            previous={last?.sets[i]}
            onDelete={() =>
              onConfirm({ title: `Delete set ${i + 1}?`, action: 'Delete set', destructive: true, run: () => deleteSet(s.id) })
            }
          />
        ))}
      </div>

      <Button variant="ghost" className="mt-1 w-full text-muted-foreground" onClick={() => addSet(entry)}>
        <Plus className="size-4" /> Add set
      </Button>
    </section>
  )
}

/* ---------- one set: the 3-second path ---------- */

function SetRow({ set, index, previous, onDelete }: { set: WorkSet; index: number; previous?: WorkSet; onDelete: () => void }) {
  const weightRef = useRef<HTMLInputElement>(null)
  const repsRef = useRef<HTMLInputElement>(null)
  const [popKey, setPopKey] = useState(0)

  function toggle() {
    if (!set.done) {
      if (set.weight == null) return weightRef.current?.focus()
      if (set.reps == null) return repsRef.current?.focus()
      navigator.vibrate?.(12)
      setPopKey((k) => k + 1)
    }
    ;(document.activeElement as HTMLElement | null)?.blur()
    updateSet(set.id, { done: !set.done, doneAt: set.done ? 0 : Date.now() })
  }

  return (
    <div
      className={cn(
        'grid grid-cols-[2.25rem_minmax(0,1fr)_4.75rem_4rem_2.75rem] items-center gap-x-1.5 rounded-lg px-1 py-1 transition-colors',
        set.done && 'bg-done',
      )}
    >
      <button
        onClick={onDelete}
        aria-label={`Set ${index + 1}, delete`}
        className="grid h-11 place-items-center rounded-md font-semibold tabular-nums text-muted-foreground outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
      >
        {index + 1}
      </button>

      <button
        disabled={!previous}
        onClick={() => previous && updateSet(set.id, { weight: previous.weight, reps: previous.reps })}
        aria-label={previous ? `Use previous: ${fmtNum(previous.weight)} by ${fmtNum(previous.reps)}` : 'No previous set'}
        className="h-11 truncate rounded-md px-1 text-left text-sm tabular-nums text-muted-foreground outline-none enabled:hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
      >
        {previous ? `${fmtNum(previous.weight)} × ${fmtNum(previous.reps)}` : '—'}
      </button>

      <NumField
        ref={weightRef}
        id={`w-${set.id}`}
        label={`Set ${index + 1} weight`}
        value={set.weight}
        decimal
        done={set.done}
        onCommit={(v) => updateSet(set.id, { weight: v })}
      />
      <NumField
        ref={repsRef}
        id={`r-${set.id}`}
        label={`Set ${index + 1} reps`}
        value={set.reps}
        done={set.done}
        onCommit={(v) => updateSet(set.id, { reps: v })}
      />

      <button
        key={popKey}
        onClick={toggle}
        aria-pressed={set.done}
        aria-label={set.done ? `Set ${index + 1} done, tap to undo` : `Log set ${index + 1}`}
        className={cn(
          'grid size-11 place-items-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
          set.done ? 'animate-pop bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground',
        )}
      >
        <Check className="size-6" strokeWidth={3} />
      </button>
    </div>
  )
}

function NumField({
  ref, id, label, value, decimal, done, onCommit,
}: {
  ref: React.Ref<HTMLInputElement>
  id: string
  label: string
  value: number | null
  decimal?: boolean
  done: boolean
  onCommit: (v: number | null) => void
}) {
  // Local text keeps half-typed values like "102." intact; the database gets the parsed number.
  const [text, setText] = useState(value == null ? '' : fmtNum(value))
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setText(value == null ? '' : fmtNum(value))
  }, [value])

  function parse(t: string) {
    const n = decimal ? parseFloat(t.replace(',', '.')) : parseInt(t, 10)
    return Number.isFinite(n) && n >= 0 ? n : null
  }

  return (
    <input
      ref={ref}
      id={id}
      aria-label={label}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      autoComplete="off"
      value={text}
      placeholder="0"
      onFocus={(e) => {
        focused.current = true
        e.currentTarget.select()
      }}
      onChange={(e) => {
        const t = e.target.value.replace(decimal ? /[^\d.,]/g : /\D/g, '')
        setText(t)
        onCommit(parse(t))
      }}
      onBlur={() => {
        focused.current = false
        setText(value == null ? '' : fmtNum(value))
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={cn(
        'h-11 w-full rounded-md border border-transparent text-center text-base font-semibold tabular-nums outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-ring focus:ring-2 focus:ring-ring/40',
        done ? 'bg-transparent' : 'bg-secondary',
      )}
    />
  )
}

/* ---------- exercise picker ---------- */

function ExercisePicker({ open, onOpenChange, workoutId }: { open: boolean; onOpenChange: (o: boolean) => void; workoutId: number }) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<string | null>(null)
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray())
  // Most recently used exercises float to the top.
  const recentIds = useLiveQuery(async () => {
    const entries = await db.entries.reverse().limit(60).toArray()
    return [...new Set(entries.map((e) => e.exerciseId))].slice(0, 6)
  })

  useEffect(() => {
    if (open) {
      setQuery('')
      setMuscle(null)
    }
  }, [open])

  const q = query.trim().toLowerCase()
  const filtered = useMemo(
    () => (exercises ?? []).filter((e) => (!muscle || e.muscle === muscle) && (!q || e.name.toLowerCase().includes(q))),
    [exercises, muscle, q],
  )
  const recent = !q && !muscle ? (recentIds ?? []).map((id) => exercises?.find((e) => e.id === id)).filter((e) => !!e) : []
  const exact = exercises?.some((e) => e.name.toLowerCase() === q)

  async function pick(id: number) {
    await addExercise(workoutId, id)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[88dvh] sm:h-[80dvh]" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Add exercise</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="exercise-search"
            placeholder="Search or create"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10"
            autoComplete="off"
          />
        </div>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {MUSCLES.map((m) => (
            <button
              key={m}
              onClick={() => setMuscle(muscle === m ? null : m)}
              aria-pressed={muscle === m}
              className={cn(
                'h-9 shrink-0 rounded-full px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                muscle === m ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
              )}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="-mx-2 flex-1 overflow-y-auto">
          {q && !exact && (
            <button
              onClick={async () => pick(await createExercise(query, muscle ?? 'Other'))}
              className="flex h-14 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold text-primary outline-none hover:bg-secondary focus-visible:bg-secondary"
            >
              <Plus className="size-5" /> Create “{query.trim()}”
            </button>
          )}
          {recent.length > 0 && <ListLabel>Recent</ListLabel>}
          {recent.map((e) => <PickRow key={`r${e.id}`} name={e.name} muscle={e.muscle} onClick={() => pick(e.id)} />)}
          {recent.length > 0 && <ListLabel>All exercises</ListLabel>}
          {filtered.map((e) => <PickRow key={e.id} name={e.name} muscle={e.muscle} onClick={() => pick(e.id)} />)}
          {filtered.length === 0 && !q && <p className="p-4 text-center text-sm text-muted-foreground">Nothing here yet.</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ListLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{children}</div>
}

function PickRow({ name, muscle, onClick }: { name: string; muscle: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex h-14 w-full items-center justify-between gap-3 rounded-lg px-3 text-left outline-none hover:bg-secondary focus-visible:bg-secondary"
    >
      <span className="truncate font-medium">{name}</span>
      <span className="shrink-0 text-sm text-muted-foreground">{muscle}</span>
    </button>
  )
}

/* ---------- finish + confirm ---------- */

function FinishDialog({ open, onOpenChange, workout }: { open: boolean; onOpenChange: (o: boolean) => void; workout: Workout }) {
  const sets = useLiveQuery(() => db.sets.where('workoutId').equals(workout.id).toArray(), [workout.id])
  const done = sets?.filter((s) => s.done) ?? []
  const skipped = (sets?.length ?? 0) - done.length

  async function finish() {
    await finishWorkout(workout.id)
    onOpenChange(false)
    navigate('home')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{done.length ? 'Finish workout?' : 'No sets logged yet'}</DialogTitle>
          <DialogDescription>
            {done.length
              ? skipped
                ? `${skipped} unticked ${skipped === 1 ? 'set' : 'sets'} won’t be saved.`
                : 'Nice work. This session goes into your history.'
              : 'Tick ✓ on at least one set, or finishing will discard this workout.'}
          </DialogDescription>
        </DialogHeader>
        {done.length > 0 && (
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ['Time', fmtDurationShort(Date.now() - workout.startedAt)],
              ['Sets', String(done.length)],
              [`Volume, ${UNIT}`, volume(done).toLocaleString()],
            ].map(([l, v]) => (
              <div key={l} className="rounded-lg bg-secondary p-3">
                <div className="font-display text-xl font-extrabold tabular-nums">{v}</div>
                <div className="text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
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

function ConfirmDialog({ confirm, onClose }: { confirm: Confirm | null; onClose: () => void }) {
  return (
    <Dialog open={!!confirm} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{confirm?.title}</DialogTitle>
          <DialogDescription className={confirm?.body ? '' : 'sr-only'}>{confirm?.body ?? confirm?.title}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" size="lg" onClick={onClose}>Cancel</Button>
          <Button
            size="lg"
            variant={confirm?.destructive ? 'destructive' : 'default'}
            onClick={async () => {
              await confirm?.run()
              onClose()
            }}
          >
            {confirm?.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

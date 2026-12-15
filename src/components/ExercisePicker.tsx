import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, Info, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/switch'
import { createExercise } from '@/lib/actions'
import { EQUIPMENT, MUSCLES } from '@/lib/exercises'
import { openSheet } from '@/lib/sheets'
import { useApp } from '@/lib/store'
import type { Equipment, ExerciseType } from '@/lib/types'
import { cn } from '@/lib/utils'

export function ExercisePicker({
  open, onOpenChange, onPick, multi = true, title = 'Add exercises',
}: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (ids: string[]) => void; multi?: boolean; title?: string }) {
  const { exercises, workouts, active } = useApp()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<string | null>(null)
  const [equip, setEquip] = useState<Equipment | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (open) {
      setQuery('')
      setMuscle(null)
      setEquip(null)
      setPicked([])
      setCreating(false)
    }
  }, [open])

  const usage = useMemo(() => {
    const count = new Map<string, number>()
    const recent: string[] = []
    for (const w of [active, ...workouts].filter(Boolean).slice(0, 40))
      for (const e of w!.exercises) {
        count.set(e.exerciseId, (count.get(e.exerciseId) ?? 0) + 1)
        if (!recent.includes(e.exerciseId)) recent.push(e.exerciseId)
      }
    return { count, recent: recent.slice(0, 8) }
  }, [workouts, active])

  const q = query.trim().toLowerCase()
  const all = useMemo(() => [...exercises.values()].sort((a, b) => a.name.localeCompare(b.name)), [exercises])
  const filtered = all.filter(
    (e) => (!muscle || e.muscle === muscle) && (!equip || e.equipment === equip) && (!q || q.split(/\s+/).every((t) => e.name.toLowerCase().includes(t))),
  )
  const recent = !q && !muscle && !equip ? usage.recent.map((id) => exercises.get(id)).filter((e) => !!e) : []
  const exact = all.some((e) => e.name.toLowerCase() === q)

  function toggle(id: string) {
    if (!multi) {
      onPick([id])
      onOpenChange(false)
      return
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  const row = (e: (typeof all)[number], key: string) => {
    const sel = picked.indexOf(e.id)
    return (
      <div key={key} className="flex items-center">
        <button
          onClick={() => toggle(e.id)}
          aria-pressed={multi ? sel >= 0 : undefined}
          className={cn(
            'flex min-h-14 flex-1 items-center gap-3 rounded-lg px-3 py-2 text-left outline-none hover:bg-secondary focus-visible:bg-secondary',
            sel >= 0 && 'bg-primary/12',
          )}
        >
          <span
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold',
              sel >= 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
            )}
          >
            {sel >= 0 ? (picked.length > 1 ? sel + 1 : <Check className="size-4" strokeWidth={3} />) : e.name[0]}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{e.name}</span>
            <span className="block text-xs text-muted-foreground">
              {e.muscle} · {EQUIPMENT.find((x) => x.id === e.equipment)?.label}
              {usage.count.get(e.id) ? ` · done ${usage.count.get(e.id)}×` : ''}
            </span>
          </span>
        </button>
        <Button variant="ghost" size="icon" aria-label={`${e.name} details`} className="text-muted-foreground" onClick={() => openSheet({ kind: 'exercise', id: e.id })}>
          <Info className="size-5" />
        </Button>
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[92dvh] gap-3 sm:h-[85dvh]" aria-describedby={undefined}>
        {creating ? (
          <CreateExercise
            initial={query}
            onBack={() => setCreating(false)}
            onDone={(id) => {
              setCreating(false)
              setQuery('')
              if (multi) setPicked((p) => [...p, id])
              else {
                onPick([id])
                onOpenChange(false)
              }
            }}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input id="exercise-search" placeholder="Search exercises" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" autoComplete="off" />
            </div>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-0.5">
              {MUSCLES.map((m) => (
                <Chip key={m} on={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>{m}</Chip>
              ))}
            </div>
            <div className="-mx-5 -mt-1 flex gap-2 overflow-x-auto px-5 pb-0.5">
              {EQUIPMENT.map((e) => (
                <Chip key={e.id} on={equip === e.id} onClick={() => setEquip(equip === e.id ? null : e.id)} subtle>{e.label}</Chip>
              ))}
            </div>
            <div className="-mx-3 flex-1 overflow-y-auto">
              {q && !exact && (
                <button
                  onClick={() => setCreating(true)}
                  className="flex h-14 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold text-primary outline-none hover:bg-secondary focus-visible:bg-secondary"
                >
                  <Plus className="size-5" /> Create “{query.trim()}”
                </button>
              )}
              {recent.length > 0 && <Label>Recent</Label>}
              {recent.map((e) => row(e, `r-${e.id}`))}
              {recent.length > 0 && <Label>All exercises</Label>}
              {filtered.map((e) => row(e, e.id))}
              {filtered.length === 0 && !q && <p className="p-4 text-center text-sm text-muted-foreground">No exercises match these filters.</p>}
              {!q && (
                <button onClick={() => setCreating(true)} className="flex h-14 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold text-primary outline-none hover:bg-secondary focus-visible:bg-secondary">
                  <Plus className="size-5" /> Create a custom exercise
                </button>
              )}
            </div>
            {multi && picked.length > 0 && (
              <Button size="lg" className="w-full" onClick={() => { onPick(picked); onOpenChange(false) }}>
                Add {picked.length} exercise{picked.length > 1 ? 's' : ''}
              </Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Chip({ on, onClick, children, subtle }: { on: boolean; onClick: () => void; children: React.ReactNode; subtle?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        'h-9 shrink-0 rounded-full px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
        on ? 'bg-primary text-primary-foreground' : subtle ? 'border border-border text-muted-foreground' : 'bg-secondary text-muted-foreground',
      )}
    >
      {children}
    </button>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{children}</div>
}

function CreateExercise({ initial, onBack, onDone }: { initial: string; onBack: () => void; onDone: (id: string) => void }) {
  const [name, setName] = useState(initial.trim())
  const [muscle, setMuscle] = useState<string>('Other')
  const [equipment, setEquipment] = useState<Equipment>('barbell')
  const [type, setType] = useState<ExerciseType>('weight')
  return (
    <form
      className="flex flex-1 flex-col gap-4 overflow-y-auto"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onDone(createExercise(name, muscle, equipment, type))
      }}
    >
      <DialogHeader className="flex-row items-center gap-1">
        <Button type="button" variant="ghost" size="icon" aria-label="Back" onClick={onBack} className="-ml-2">
          <ChevronLeft className="size-6" />
        </Button>
        <DialogTitle>New exercise</DialogTitle>
      </DialogHeader>
      <label className="space-y-1.5">
        <span className="text-sm font-medium">Name</span>
        <Input id="new-exercise-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Landmine Press" autoFocus />
      </label>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">What you log</span>
        <Segmented
          label="What you log"
          value={type}
          onChange={setType}
          options={[{ value: 'weight', label: 'Weight & reps' }, { value: 'bodyweight', label: 'Reps' }, { value: 'time', label: 'Time' }]}
        />
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Muscle group</span>
        <div className="flex flex-wrap gap-2">
          {MUSCLES.map((m) => <Chip key={m} on={muscle === m} onClick={() => setMuscle(m)}>{m}</Chip>)}
        </div>
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Equipment</span>
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT.map((e) => <Chip key={e.id} on={equipment === e.id} onClick={() => setEquipment(e.id)}>{e.label}</Chip>)}
        </div>
      </div>
      <Button size="lg" type="submit" className="mt-auto w-full" disabled={!name.trim()}>Create exercise</Button>
    </form>
  )
}

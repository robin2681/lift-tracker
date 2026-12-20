import { useRef, useState } from 'react'
import { Calculator, ChevronLeft, ChevronRight, Cloud, Share2, CloudOff, Disc3, Download, FileUp, HardDrive, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { WhoopPanel } from '@/components/WhoopPanel'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented, Switch } from '@/components/ui/switch'
import { updateSettings } from '@/lib/actions'
import { backupJSON, importBackup, importCSV, saveFile, setsCSV, type ImportResult } from '@/lib/io'
import { openSheet } from '@/lib/sheets'
import { allDocs, remove, useApp, type SyncStatus } from '@/lib/store'
import { toast } from '@/lib/toast'
import type { Unit } from '@/lib/types'
import { fmt, fmtClock, todayISO } from '@/lib/units'
import { appUrl } from '@/lib/routinelink'
import { cn } from '@/lib/utils'

const SYNC: Record<SyncStatus, { icon: typeof Cloud; title: string; body: string }> = {
  synced: { icon: Cloud, title: 'Synced', body: 'Your log is saved to your account and shows up on every device where you open this app.' },
  connecting: { icon: Cloud, title: 'Connecting…', body: 'Everything is saved on this device meanwhile.' },
  offline: { icon: CloudOff, title: 'Can’t reach your account yet', body: 'Workouts are saved on this device and will sync when the connection is back.' },
  error: { icon: CloudOff, title: 'Sync stopped', body: 'Workouts are saved on this device. Reload the app to reconnect.' },
  full: { icon: CloudOff, title: 'Cloud storage is full', body: 'New changes are saved on this device only. Export a backup to be safe.' },
  local: { icon: HardDrive, title: 'Saved in this browser', body: 'Your log is private to you and kept in this browser on this device. Export a backup now and then (Your data → Export backup) so you never lose it.' },
}

export default function SettingsScreen() {
  const st = useApp()
  const s = st.settings
  const u = s.unit
  const sync = SYNC[st.sync]

  return (
    <div className="space-y-6">
      <div>
        <a href="#home" className="-ml-1 mb-1 inline-flex items-center gap-1 rounded-md px-1 text-sm font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronLeft className="size-4" /> Home
        </a>
        <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">Settings</h1>
      </div>

      <div className={cn('flex gap-3 rounded-2xl p-4', st.sync === 'synced' ? 'bg-primary/12' : 'bg-card')}>
        <sync.icon className={cn('mt-0.5 size-6 shrink-0', st.sync === 'synced' ? 'text-primary' : 'text-muted-foreground')} />
        <div>
          <div className="font-semibold">{sync.title}</div>
          <p className="text-sm text-muted-foreground">{sync.body}</p>
          {!st.storageOk && <p className="mt-1 text-sm text-amber-400">This browser blocked on-device storage, so nothing survives a reload unless sync is on.</p>}
        </div>
      </div>

      <ShareRow />

      <WhoopPanel />

      <Group title="Units">
        <Row label="Weight unit" hint="Changing it converts everything you’ve logged">
          <Segmented<Unit> label="Weight unit" value={u} onChange={(v) => updateSettings({ unit: v })} options={[{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }]} className="w-32" />
        </Row>
      </Group>

      <Group title="Workout">
        <Row label="Default rest timer" hint="For newly added exercises">
          <select
            id="default-rest"
            value={s.defaultRest}
            onChange={(e) => updateSettings({ defaultRest: Number(e.target.value) })}
            className="h-11 rounded-md bg-secondary px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {[30, 45, 60, 90, 120, 150, 180, 240, 300].map((v) => <option key={v} value={v}>{fmtClock(v)}</option>)}
          </select>
        </Row>
        <Toggle id="auto-rest" label="Start rest timer when a set is logged" value={s.autoRest} set={(v) => updateSettings({ autoRest: v })} />
        <Toggle id="sound" label="Sound when rest is over" value={s.sound} set={(v) => updateSettings({ sound: v })} />
        <Toggle id="vibrate" label="Vibrate when rest is over" hint="Android phones" value={s.vibrate} set={(v) => updateSettings({ vibrate: v })} />
        <Toggle id="keep-awake" label="Keep screen on during workouts" value={s.keepAwake} set={(v) => updateSettings({ keepAwake: v })} />
        <Toggle id="show-rpe" label="Log RPE (effort) per set" hint="Adds an RPE column; 10 = nothing left" value={s.showRpe} set={(v) => updateSettings({ showRpe: v })} />
        <Row label="Weekly goal" hint="Workouts per week">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="icon" aria-label="Lower weekly goal" onClick={() => updateSettings({ weeklyGoal: Math.max(1, s.weeklyGoal - 1) })}><Minus className="size-4" /></Button>
            <span className="w-6 text-center text-lg font-bold tabular-nums">{s.weeklyGoal}</span>
            <Button variant="secondary" size="icon" aria-label="Raise weekly goal" onClick={() => updateSettings({ weeklyGoal: Math.min(7, s.weeklyGoal + 1) })}><Plus className="size-4" /></Button>
          </div>
        </Row>
      </Group>

      <Group title="Bar & plates">
        <Row label={`Barbell weight (${u})`}>
          <Input
            id="bar-weight"
            inputMode="decimal"
            className="w-24 text-center"
            defaultValue={fmt(s.bar[u])}
            key={u}
            onBlur={(e) => {
              const v = parseFloat(e.target.value)
              if (v >= 0) updateSettings({ bar: { ...s.bar, [u]: v } })
            }}
          />
        </Row>
        <div className="space-y-2 px-4 py-3">
          <div className="text-sm">Plates you have ({u})</div>
          <div className="flex flex-wrap gap-2">
            {(u === 'lb' ? [55, 45, 35, 25, 15, 10, 5, 2.5, 1.25] : [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5]).map((p) => {
              const on = s.plates[u].includes(p)
              return (
                <button
                  key={p}
                  aria-pressed={on}
                  onClick={() => updateSettings({ plates: { ...s.plates, [u]: on ? s.plates[u].filter((x) => x !== p) : [...s.plates[u], p].sort((a, b) => b - a) } })}
                  className={cn('h-10 min-w-12 rounded-full px-3 text-sm font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring', on ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')}
                >
                  {p}
                </button>
              )
            })}
          </div>
        </div>
      </Group>

      <Group title="Tools">
        <LinkRow icon={Disc3} label="Plate calculator" onClick={() => openSheet({ kind: 'plates' })} />
        <LinkRow icon={Calculator} label="One-rep max calculator" onClick={() => openSheet({ kind: 'onerm' })} />
      </Group>

      {st.custom.length > 0 && (
        <Group title="My custom exercises">
          {st.custom.map((c) => <LinkRow key={c.id} label={c.name} hint={c.muscle} onClick={() => openSheet({ kind: 'exercise', id: c.id })} />)}
        </Group>
      )}

      <DataSection />

      <p className="pb-4 text-center text-xs text-muted-foreground">
        {st.workouts.length} workouts · {st.routines.length} routines · {st.body.length} weigh-ins
      </p>
    </div>
  )
}

function DataSection() {
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ name: string; text: string; kind: 'csv' | 'json' } | null>(null)
  const [unit, setUnit] = useState<Unit>(useApp().settings.unit)
  const [preview, setPreview] = useState<ImportResult | null>(null)
  const [err, setErr] = useState('')
  const [wipe, setWipe] = useState(false)

  const exp = async (kind: 'json' | 'csv') => {
    try {
      const how = kind === 'json'
        ? await saveFile(`lift-tracker-backup-${todayISO()}.json`, backupJSON(), 'application/json')
        : await saveFile(`lift-tracker-sets-${todayISO()}.csv`, setsCSV(), 'text/csv')
      if (how === 'copied') toast({ title: 'Copied to clipboard', body: 'Paste it into Notes or a file to keep it' })
    } catch {
      toast({ title: 'Couldn’t save the file here' })
    }
  }

  async function onFile(f: File) {
    setErr('')
    const text = await f.text()
    const kind = f.name.toLowerCase().endsWith('.json') || text.trimStart().startsWith('{') ? 'json' : 'csv'
    setPending({ name: f.name, text, kind })
    if (kind === 'csv') {
      try {
        setPreview(importCSV(text, unit, true))
      } catch (e) {
        setErr((e as Error).message)
      }
    }
  }

  return (
    <Group title="Your data">
      <LinkRow icon={Download} label="Export backup" hint="Everything, as a file you can restore later" onClick={() => exp('json')} />
      <LinkRow icon={Download} label="Export sets as CSV" hint="Opens in any spreadsheet" onClick={() => exp('csv')} />
      <LinkRow icon={FileUp} label="Import" hint="A backup, or a workout CSV exported from another app" onClick={() => file.current?.click()} />
      <input ref={file} type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
      <button onClick={() => setWipe(true)} className="flex h-14 w-full items-center px-4 text-left text-destructive outline-none hover:bg-secondary focus-visible:bg-secondary">Erase all data…</button>

      <Dialog open={!!pending} onOpenChange={(o) => !o && (setPending(null), setPreview(null), setErr(''))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import {pending?.kind === 'json' ? 'backup' : 'workouts'}</DialogTitle>
            <DialogDescription className="break-all">{pending?.name}</DialogDescription>
          </DialogHeader>
          {pending?.kind === 'csv' && (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">Weights in this file are in</span>
                <Segmented<Unit> label="File unit" value={unit} onChange={(v) => { setUnit(v); try { setPreview(importCSV(pending.text, v, true)) } catch { /* shown below */ } }} options={[{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }]} className="w-32" />
              </div>
              {preview && (
                <p className="rounded-lg bg-secondary p-3 text-sm">
                  Found <b>{preview.workouts}</b> workouts and <b>{preview.sets}</b> sets.
                  {preview.newExercises.length > 0 && <> {preview.newExercises.length} exercise names are new and will be added as custom exercises.</>}
                  {preview.skipped > 0 && <> {preview.skipped} rows are skipped (empty, or already in your log).</>}
                </p>
              )}
            </>
          )}
          {pending?.kind === 'json' && <p className="text-sm text-muted-foreground">Restores workouts, routines, exercises, weigh-ins and settings from the backup. Items already here with the same id are replaced.</p>}
          {err && <p className="text-sm text-destructive">{err}</p>}
          <DialogFooter>
            <Button variant="secondary" size="lg" onClick={() => setPending(null)}>Cancel</Button>
            <Button
              size="lg"
              disabled={!!err || (pending?.kind === 'csv' && !preview?.workouts)}
              onClick={() => {
                try {
                  if (pending?.kind === 'json') toast({ title: `Restored ${importBackup(pending.text)} items` })
                  else if (pending) {
                    const r = importCSV(pending.text, unit)
                    toast({ title: `Imported ${r.workouts} workouts`, body: `${r.sets} sets` })
                  }
                  setPending(null)
                  setPreview(null)
                } catch (e) {
                  setErr((e as Error).message)
                }
              }}
            >
              Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={wipe} onOpenChange={setWipe}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Erase everything?</DialogTitle>
            <DialogDescription>All workouts, routines, exercises, weigh-ins and settings are deleted here and on your other devices. Export a backup first if you might want them back.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" size="lg" onClick={() => setWipe(false)}>Cancel</Button>
            <Button variant="destructive" size="lg" onClick={() => { for (const d of allDocs()) remove(d.id); setWipe(false); toast({ title: 'All data erased' }) }}>Erase all data</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Group>
  )
}

/** Claude's own share control, shown only where the page is a Claude link and you may share it. */
function ShareRow() {
  const url = appUrl()
  if (url)
    return (
      <Button
        size="lg"
        className="w-full"
        onClick={async () => {
          try {
            if (navigator.share) await navigator.share({ title: 'Lift Tracker', text: 'I track my lifts, mobility and recovery with this free app. Add it to your home screen:', url })
            else {
              await navigator.clipboard.writeText(url)
              toast({ title: 'Link copied', body: 'Send it to a friend.' })
            }
          } catch { /* cancelled */ }
        }}
      >
        <Share2 className="size-4" /> Invite a friend
      </Button>
    )
  return (
    <claude-share
      style={{
        // Restyle the platform's button to match the app.
        ['--claude-color' as string]: '#ffffff',
        ['--claude-background' as string]: 'var(--primary)',
        ['--claude-radius' as string]: '10px',
        ['--claude-height' as string]: '44px',
        display: 'block',
      }}
    />
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{title}</h2>
      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-card">{children}</div>
    </section>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div>{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

function Toggle({ id, label, hint, value, set }: { id: string; label: string; hint?: string; value: boolean; set: (v: boolean) => void }) {
  return (
    <Row label={label} hint={hint}>
      <Switch id={id} label={label} checked={value} onChange={set} />
    </Row>
  )
}

function LinkRow({ icon: Icon, label, hint, onClick }: { icon?: typeof Disc3; label: string; hint?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-secondary focus-visible:bg-secondary">
      {Icon && <Icon className="size-5 shrink-0 text-primary" />}
      <div className="min-w-0 flex-1">
        <div>{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <ChevronRight className="size-5 text-muted-foreground" />
    </button>
  )
}

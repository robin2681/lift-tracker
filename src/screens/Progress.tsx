import { useMemo, useState } from 'react'
import { ChevronRight, Plus, Search, Share2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/switch'
import { ColumnChart, LineChart, RankBars } from '@/components/charts'
import { deleteBodyWeight, logBodyWeight } from '@/lib/actions'
import { useAnalysis } from '@/lib/hooks'
import { openSheet } from '@/lib/sheets'
import { muscleSets, weekStreak, weeks } from '@/lib/stats'
import { exerciseInfo, useApp } from '@/lib/store'
import { fmt, fmtClock, fmtDate, fmtThousands, fromDisplay, parseISO, toDisplay, todayISO } from '@/lib/units'

type WeekMetric = 'volume' | 'workouts' | 'sets' | 'minutes'

export default function ProgressScreen() {
  const { workouts, settings, body } = useApp()
  const u = settings.unit
  const { records } = useAnalysis()
  const [wm, setWm] = useState<WeekMetric>('volume')
  const [range, setRange] = useState<'7' | '30'>('7')
  const [q, setQ] = useState('')
  const [bwOpen, setBwOpen] = useState(false)

  const wk = useMemo(() => weeks(workouts, 12), [workouts])
  const streak = useMemo(() => weekStreak(workouts), [workouts])
  const muscles = useMemo(() => muscleSets(workouts, Date.now() - Number(range) * 864e5, (id) => exerciseInfo(id).muscle), [workouts, range])
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()

  const exList = useMemo(() => {
    const seen = new Map<string, { last: number; count: number }>()
    for (const w of workouts)
      for (const e of w.exercises) {
        const cur = seen.get(e.exerciseId)
        seen.set(e.exerciseId, { last: Math.max(cur?.last ?? 0, w.startedAt), count: (cur?.count ?? 0) + 1 })
      }
    return [...seen.entries()].map(([id, v]) => ({ id, ...v, info: exerciseInfo(id) })).sort((a, b) => b.count - a.count)
  }, [workouts])
  const filtered = exList.filter((e) => e.info.name.toLowerCase().includes(q.trim().toLowerCase()))

  const chartData = wk.map((w) => ({
    label: fmtDate(w.start, { month: 'short', day: 'numeric' }),
    value: wm === 'volume' ? Math.round(toDisplay(w.volume, u)) : w[wm],
    tip: `Week of ${fmtDate(w.start, { month: 'short', day: 'numeric' })}`,
  }))
  const fmtWeek = (v: number) => (wm === 'volume' ? `${fmtThousands(v)} ${u}` : wm === 'minutes' ? `${v} min` : `${v} ${wm}`)

  const bwPoints = body.slice(-60).map((b) => ({ x: parseISO(b.date).getTime(), y: toDisplay(b.kg, u), tip: 'body weight' }))
  const latest = body.at(-1)
  const monthAgo = body.find((b) => parseISO(b.date).getTime() >= Date.now() - 30 * 864e5)
  const delta = latest && monthAgo && monthAgo !== latest ? toDisplay(latest.kg - monthAgo.kg, u) : null

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">Progress</h1>
        <Button variant="secondary" size="sm" className="rounded-full" onClick={() => openSheet({ kind: 'share', target: { type: 'week' } })}>
          <Share2 className="size-4" /> Share week
        </Button>
      </header>

      <div className="grid grid-cols-3 gap-2">
        {[
          ['Workouts', String(workouts.length), 'all time'],
          ['Streak', `${streak} wk`, 'weeks in a row'],
          ['This month', fmtThousands(toDisplay(workouts.filter((w) => w.startedAt >= monthStart).reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.filter((s) => s.done && s.type !== 'warmup').reduce((k, s) => k + (s.weight ?? 0) * (s.reps ?? 0), 0), 0), 0), u)), `${u} lifted`],
        ].map(([l, v, s]) => (
          <div key={l} className="rounded-2xl bg-card p-3.5">
            <div className="text-xs text-muted-foreground">{l}</div>
            <div className="font-display text-2xl font-extrabold">{v}</div>
            <div className="text-xs text-muted-foreground">{s}</div>
          </div>
        ))}
      </div>

      <section className="space-y-3 rounded-2xl bg-card p-4">
        <h2 className="font-display text-lg font-bold">Last 12 weeks</h2>
        <Segmented
          label="Weekly metric"
          value={wm}
          onChange={setWm}
          options={[{ value: 'volume', label: 'Volume' }, { value: 'workouts', label: 'Workouts' }, { value: 'sets', label: 'Sets' }, { value: 'minutes', label: 'Time' }]}
        />
        <ColumnChart data={chartData} format={fmtWeek} label={`Weekly ${wm}, last 12 weeks`} />
      </section>

      <section className="space-y-3 rounded-2xl bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Sets per muscle</h2>
          <Segmented label="Range" value={range} onChange={setRange} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} className="w-44" />
        </div>
        <RankBars rows={muscles} unit="sets" />
        <p className="text-xs text-muted-foreground">Working sets only. Around 10–20 hard sets a week per muscle is a common target for growth.</p>
      </section>

      <section className="space-y-3 rounded-2xl bg-card p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Body weight</h2>
            {latest && (
              <p className="text-sm text-muted-foreground">
                <b className="text-foreground">{fmt(toDisplay(latest.kg, u))} {u}</b>
                {delta != null && ` · ${delta > 0 ? '+' : ''}${fmt(delta)} ${u} in 30 days`}
              </p>
            )}
          </div>
          <Button size="sm" onClick={() => setBwOpen(true)}><Plus className="size-4" /> Log</Button>
        </div>
        {bwPoints.length >= 2 ? (
          <LineChart points={bwPoints} format={(v) => `${fmt(v)} ${u}`} height={160} label="Body weight over time" />
        ) : (
          <p className="py-3 text-sm text-muted-foreground">{bwPoints.length ? 'Log one more weigh-in to see the trend.' : 'Weigh in now and then to track the trend.'}</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Exercises</h2>
        {exList.length > 4 && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input id="progress-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an exercise" className="pl-10" />
          </div>
        )}
        {exList.length === 0 && <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Exercises you log appear here with charts and records.</p>}
        <div className="overflow-hidden rounded-2xl bg-card">
          {filtered.map(({ id, info, count, last }, i) => {
            const r = records.get(id)
            const best = info.type === 'weight' ? (r?.e1rm ? `${fmt(toDisplay(r.e1rm.value, u), 0)} ${u}` : '') : info.type === 'bodyweight' ? (r?.reps ? `${r.reps.value} reps` : '') : r?.time ? fmtClock(r.time.value) : ''
            return (
              <button
                key={id}
                onClick={() => openSheet({ kind: 'exercise', id })}
                className={`flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left outline-none hover:bg-secondary focus-visible:bg-secondary ${i ? 'border-t border-border' : ''}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{info.name}</div>
                  <div className="text-xs text-muted-foreground">{count} session{count > 1 ? 's' : ''} · last {fmtDate(last, { month: 'short', day: 'numeric' })}</div>
                </div>
                {best && (
                  <div className="text-right">
                    <div className="font-semibold tabular-nums">{best}</div>
                    <div className="text-xs text-muted-foreground">{info.type === 'weight' ? 'est. 1RM' : 'best'}</div>
                  </div>
                )}
                <ChevronRight className="size-5 text-muted-foreground" />
              </button>
            )
          })}
        </div>
      </section>

      <BodyWeightDialog open={bwOpen} onOpenChange={setBwOpen} />
    </div>
  )
}

function BodyWeightDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { body, settings } = useApp()
  const u = settings.unit
  const [date, setDate] = useState(todayISO())
  const [val, setVal] = useState('')
  const last = body.at(-1)
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (o) { setDate(todayISO()); setVal(last ? fmt(toDisplay(last.kg, u)) : '') } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log body weight</DialogTitle>
          <DialogDescription>One entry per day; logging again replaces it.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            const n = parseFloat(val)
            if (!n) return
            logBodyWeight(date, fromDisplay(n, u))
            onOpenChange(false)
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Weight ({u})</span>
              <Input id="bw-value" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} autoFocus />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Date</span>
              <Input id="bw-date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
            </label>
          </div>
          <Button size="lg" type="submit" className="w-full" disabled={!parseFloat(val)}>Save</Button>
        </form>
        {body.length > 0 && (
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {[...body].reverse().slice(0, 20).map((b) => (
              <div key={b.date} className="flex items-center justify-between rounded-md px-2 py-1 text-sm">
                <span className="text-muted-foreground">{parseISO(b.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                <span className="flex items-center gap-2 tabular-nums">
                  {fmt(toDisplay(b.kg, u))} {u}
                  <Button variant="ghost" size="icon" className="size-9 text-muted-foreground" aria-label={`Delete ${b.date}`} onClick={() => deleteBodyWeight(b.date)}><Trash2 className="size-4" /></Button>
                </span>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useApp } from '@/lib/store'
import { fmt, platesFor, toDisplay } from '@/lib/units'

/* Plate colours follow the common gym convention so the picture matches the rack. */
const PLATE_STYLE: Record<string, { bg: string; ink: string }> = {
  'kg:25': { bg: '#d9363e', ink: '#fff' }, 'kg:20': { bg: '#2f6fdf', ink: '#fff' }, 'kg:15': { bg: '#e5b821', ink: '#1a1a1a' },
  'kg:10': { bg: '#2f9e57', ink: '#fff' }, 'kg:5': { bg: '#eef0f3', ink: '#1a1a1a' }, 'kg:2.5': { bg: '#3a3f48', ink: '#fff' },
  'kg:1.25': { bg: '#8a9099', ink: '#fff' },
  'lb:55': { bg: '#d9363e', ink: '#fff' }, 'lb:45': { bg: '#2f6fdf', ink: '#fff' }, 'lb:35': { bg: '#e5b821', ink: '#1a1a1a' },
  'lb:25': { bg: '#2f9e57', ink: '#fff' }, 'lb:10': { bg: '#eef0f3', ink: '#1a1a1a' }, 'lb:5': { bg: '#3a3f48', ink: '#fff' },
  'lb:2.5': { bg: '#8a9099', ink: '#fff' },
}

export function PlateCalculator({ kg }: { kg?: number }) {
  const { settings } = useApp()
  const u = settings.unit
  const bar = settings.bar[u]
  const plates = settings.plates[u]
  const [text, setText] = useState(() => (kg ? fmt(toDisplay(kg, u)) : String(u === 'lb' ? 135 : 60)))
  const target = parseFloat(text) || 0
  const { perSide, remainder } = platesFor(target, bar, plates)
  const step = u === 'lb' ? 5 : 2.5
  const maxPlate = Math.max(...plates)

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle>Plate calculator</DialogTitle>
        <DialogDescription>{fmt(bar)} {u} bar · plates per side</DialogDescription>
      </DialogHeader>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="icon" aria-label={`Minus ${step} ${u}`} onClick={() => setText(String(Math.max(0, target - step)))}><Minus className="size-5" /></Button>
        <div className="relative flex-1">
          <Input id="plate-target" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, ''))} className="h-14 text-center font-display text-3xl font-extrabold" aria-label={`Target weight in ${u}`} />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">{u}</span>
        </div>
        <Button variant="secondary" size="icon" aria-label={`Plus ${step} ${u}`} onClick={() => setText(String(target + step))}><Plus className="size-5" /></Button>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-background p-4">
        <div className="flex h-40 min-w-max items-center" role="img" aria-label={perSide.length ? `Each side: ${perSide.join(', ')} ${u}` : 'Empty bar'}>
          <div className="h-3 w-10 rounded-l bg-zinc-400" />
          <div className="h-7 w-2.5 rounded-sm bg-zinc-300" />
          {perSide.map((p, i) => {
            const st = PLATE_STYLE[`${u}:${p}`] ?? { bg: '#6b7280', ink: '#fff' }
            const h = 44 + (p / maxPlate) * 108
            return (
              <div
                key={i}
                className="ml-0.5 grid place-items-center rounded-[5px] text-[11px] font-bold shadow-[inset_-3px_0_0_rgba(0,0,0,0.25),inset_2px_0_0_rgba(255,255,255,0.25)]"
                style={{ height: h, width: p >= maxPlate * 0.5 ? 22 : 16, background: st.bg, color: st.ink }}
              >
                <span className="-rotate-90 whitespace-nowrap">{fmt(p, 2)}</span>
              </div>
            )
          })}
          <div className="h-3 w-12 rounded-r bg-zinc-400" />
        </div>
      </div>

      {target < bar ? (
        <p className="text-center text-sm text-muted-foreground">Less than the bar ({fmt(bar)} {u}).</p>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {Object.entries(perSide.reduce<Record<string, number>>((m, p) => ({ ...m, [p]: (m[p] ?? 0) + 1 }), {}))
              .sort((a, b) => +b[0] - +a[0])
              .map(([p, n]) => (
                <span key={p} className="rounded-full bg-secondary px-3 py-1.5 text-sm font-semibold tabular-nums">{n} × {fmt(+p, 2)} {u}</span>
              ))}
            {!perSide.length && <span className="text-sm text-muted-foreground">Just the bar.</span>}
          </div>
          {remainder > 0 && <p className="text-sm text-amber-400">{fmt(remainder, 2)} {u} can’t be made with your plates; loaded weight is {fmt(target - remainder, 2)} {u}.</p>}
        </div>
      )}
    </div>
  )
}

export function OneRepMax() {
  const { settings } = useApp()
  const u = settings.unit
  const [w, setW] = useState(u === 'lb' ? '185' : '80')
  const [r, setR] = useState('5')
  const weight = parseFloat(w) || 0
  const reps = Math.round(parseFloat(r) || 0)
  // Average of Epley and Brzycki: they bracket each other in the 2–10 rep range.
  const max = !weight || !reps ? 0 : reps === 1 ? weight : (weight * (1 + reps / 30) + (reps < 37 ? weight * (36 / (37 - reps)) : 0)) / (reps < 37 ? 2 : 1)
  const rows = [[100, 1], [95, 2], [93, 3], [90, 4], [87, 5], [85, 6], [83, 7], [80, 8], [77, 9], [75, 10], [70, 12], [65, 15]]

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle>One-rep max</DialogTitle>
        <DialogDescription>Estimate your max from any set, then see what to load for other rep targets.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Weight ({u})</span>
          <Input id="orm-weight" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value.replace(/[^\d.]/g, ''))} />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Reps</span>
          <Input id="orm-reps" inputMode="numeric" value={r} onChange={(e) => setR(e.target.value.replace(/\D/g, ''))} />
        </label>
      </div>
      <div className="rounded-2xl bg-primary p-5 text-primary-foreground">
        <div className="text-sm opacity-85">Estimated 1RM</div>
        <div className="font-display text-5xl font-extrabold">{max ? fmt(max) : '–'} <span className="text-2xl">{u}</span></div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {rows.map(([pct, reps]) => (
          <div key={pct} className="rounded-lg bg-secondary px-3 py-2">
            <div className="text-xs text-muted-foreground">{pct}% · {reps} rep{reps > 1 ? 's' : ''}</div>
            <div className="font-semibold tabular-nums">{max ? fmt((max * pct) / 100) : '–'}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

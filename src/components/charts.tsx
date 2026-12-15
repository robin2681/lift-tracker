import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** Round axis ticks: 0 / 50 / 100 … */
function niceTicks(min: number, max: number, count = 4) {
  if (min === max) {
    min -= 1
    max += 1
  }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const out: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1000) / 1000)
  return out
}

const tick = (v: number) => (Math.abs(v) >= 10000 ? `${Math.round(v / 1000)}K` : v.toLocaleString())

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export interface Point {
  x: number
  y: number
  tip: string // tooltip line 2 (line 1 is the formatted value)
}

/** Single-series line: 2px line, 10% area wash, ringed dots, crosshair + tooltip on hover/tap. */
export function LineChart({ points, format, height = 190, label }: { points: Point[]; format: (v: number) => string; height?: number; label: string }) {
  const [wrap, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 44, r: 14, t: 14, b: 26 }
  const geo = useMemo(() => {
    if (!points.length || !width) return null
    const ys = points.map((p) => p.y)
    const ticks = niceTicks(Math.min(...ys), Math.max(...ys))
    const [y0, y1] = [ticks[0], ticks.at(-1)!]
    const xs = points.map((p) => p.x)
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)]
    const iw = width - pad.l - pad.r
    const ih = height - pad.t - pad.b
    const sx = (x: number) => pad.l + (x1 === x0 ? iw / 2 : ((x - x0) / (x1 - x0)) * iw)
    const sy = (y: number) => pad.t + ih - ((y - y0) / (y1 - y0 || 1)) * ih
    const pts = points.map((p) => [sx(p.x), sy(p.y)] as const)
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('')
    const area = `${line}L${pts.at(-1)![0]},${pad.t + ih}L${pts[0][0]},${pad.t + ih}Z`
    return { ticks, sy, pts, line, area, ih }
  }, [points, width, height, pad.l, pad.r, pad.t, pad.b])

  if (!points.length) return <div className="grid h-40 place-items-center text-sm text-muted-foreground">No data yet</div>

  const near = (clientX: number, el: Element) => {
    if (!geo) return
    const x = clientX - el.getBoundingClientRect().left
    let best = 0
    geo.pts.forEach(([px], i) => Math.abs(px - x) < Math.abs(geo.pts[best][0] - x) && (best = i))
    setHover(best)
  }
  const fmtDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const h = hover != null && geo ? geo.pts[hover] : null
  const showDots = points.length <= 24

  return (
    <div ref={wrap} className="relative select-none">
      {geo && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          tabIndex={0}
          className="block touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          onPointerMove={(e) => near(e.clientX, e.currentTarget)}
          onPointerDown={(e) => near(e.clientX, e.currentTarget)}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setHover((i) => Math.max(0, (i ?? points.length) - 1))
            if (e.key === 'ArrowRight') setHover((i) => Math.min(points.length - 1, (i ?? -1) + 1))
          }}
        >
          {geo.ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={geo.sy(t)} y2={geo.sy(t)} stroke="var(--border)" strokeWidth={1} />
              <text x={pad.l - 8} y={geo.sy(t)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--muted-foreground)" className="tabular-nums">{tick(t)}</text>
            </g>
          ))}
          <path d={geo.area} fill="var(--primary)" opacity={0.1} />
          <path d={geo.line} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {geo.pts.map(([x, y], i) =>
            showDots || i === geo.pts.length - 1 ? <circle key={i} cx={x} cy={y} r={4} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} /> : null,
          )}
          <text x={pad.l} y={height - 6} fontSize={12} fill="var(--muted-foreground)">{fmtDate(points[0].x)}</text>
          {points.length > 1 && <text x={width - pad.r} y={height - 6} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">{fmtDate(points.at(-1)!.x)}</text>}
          {h && (
            <>
              <line x1={h[0]} x2={h[0]} y1={pad.t} y2={pad.t + geo.ih} stroke="var(--muted-foreground)" strokeWidth={1} />
              <circle cx={h[0]} cy={h[1]} r={6} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
            </>
          )}
        </svg>
      )}
      {h && hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: Math.min(Math.max(h[0] - 70, 0), width - 140), width: 140 }}
        >
          <div className="font-semibold text-foreground tabular-nums">{format(points[hover].y)}</div>
          <div className="text-muted-foreground">{fmtDate(points[hover].x)} · {points[hover].tip}</div>
        </div>
      )}
    </div>
  )
}

/** Column chart, one series. Past columns are a softer step of the accent; the last is full. */
export function ColumnChart({ data, format, height = 170, label }: { data: { label: string; value: number; tip: string }[]; format: (v: number) => string; height?: number; label: string }) {
  const [wrap, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 44, r: 6, t: 20, b: 24 }
  const max = Math.max(...data.map((d) => d.value), 0)
  const ticks = niceTicks(0, max || 1, 3)
  const top = ticks.at(-1)!
  const iw = Math.max(0, width - pad.l - pad.r)
  const ih = height - pad.t - pad.b
  const band = iw / Math.max(1, data.length)
  const bw = Math.min(24, band - 2)
  const sy = (v: number) => pad.t + ih - (v / top) * ih

  return (
    <div ref={wrap} className="relative select-none">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} className="block" onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={sy(t)} y2={sy(t)} stroke="var(--border)" strokeWidth={1} />
              <text x={pad.l - 8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--muted-foreground)" className="tabular-nums">{tick(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = pad.l + i * band + (band - bw) / 2
            const y = sy(d.value)
            const hgt = pad.t + ih - y
            const r = Math.min(4, hgt)
            const last = i === data.length - 1
            return (
              <g key={i}>
                {hgt > 0 && (
                  <path
                    d={`M${x},${pad.t + ih}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${pad.t + ih}Z`}
                    fill="var(--primary)"
                    opacity={last || hover === i ? 1 : 0.45}
                  />
                )}
                {((i % Math.ceil(data.length / 6) === 0 && i < data.length - Math.ceil(data.length / 6)) || last) && (
                  <text x={x + bw / 2} y={height - 6} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">{d.label}</text>
                )}
                {last && d.value > 0 && (
                  <text x={x + bw} y={y - 6} textAnchor="end" fontSize={12} fontWeight={600} fill="var(--foreground)">{format(d.value)}</text>
                )}
                <rect
                  x={pad.l + i * band} y={pad.t} width={band} height={ih} fill="transparent"
                  onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}
                  tabIndex={0} aria-label={`${d.label}: ${format(d.value)}`} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  className="outline-none"
                />
              </g>
            )
          })}
        </svg>
      )}
      {hover != null && (
        <div
          className={cn('pointer-events-none absolute z-10 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs shadow-lg')}
          style={{ left: Math.min(Math.max(pad.l + hover * band + band / 2 - 70, 0), width - 140), top: 0, width: 140 }}
        >
          <div className="font-semibold tabular-nums">{format(data[hover].value)}</div>
          <div className="text-muted-foreground">{data[hover].tip}</div>
        </div>
      )}
    </div>
  )
}

/** Horizontal HTML bars for a ranked list (e.g. sets per muscle). */
export function RankBars({ rows, unit }: { rows: [string, number][]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]))
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">No sets logged in this period</p>
  return (
    <div className="space-y-2.5">
      {rows.map(([name, n]) => (
        <div key={name} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">{name}</span>
          <span className="h-3 rounded-r-[4px] bg-primary" style={{ width: `${(n / max) * 100}%` }} />
          <span className="text-right font-semibold tabular-nums" aria-label={`${n} ${unit}`}>{n}</span>
        </div>
      ))}
    </div>
  )
}

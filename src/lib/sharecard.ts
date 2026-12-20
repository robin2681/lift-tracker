import { routineMinutes, ROUTINE_BY_ID } from './mobility'
import { PR_LABEL, sessionsFor, weekStreak, workoutSetCount, workoutVolume, type PRKind, type Records } from './stats'
import { exerciseInfo, getState } from './store'
import type { ExerciseInfo, Routine, SetEntry, Unit, Workout } from './types'
import { e1rm, fmt, fmtClock, fmtDate, fmtThousands, fmtW, startOfWeek, toDisplay } from './units'

/* ---------- what goes on a card ---------- */

export interface CardData {
  eyebrow: string
  title: string
  stats: { label: string; value: string }[]
  lines: { name: string; detail: string; pr?: boolean }[]
  badge?: string
  spark?: number[]
}

const setLabel = (s: SetEntry, info: ExerciseInfo, u: Unit) =>
  info.type === 'time' ? fmtClock(s.seconds) : info.type === 'bodyweight' ? `${s.reps} reps${s.weight ? ` +${fmtW(s.weight, u)}` : ''}` : `${fmtW(s.weight, u)} ${u} × ${s.reps}`

function bestSet(sets: SetEntry[], info: ExerciseInfo) {
  return [...sets].sort((a, b) =>
    info.type === 'time' ? (b.seconds ?? 0) - (a.seconds ?? 0) : info.type === 'bodyweight' ? (b.reps ?? 0) - (a.reps ?? 0) : e1rm(b.weight ?? 0, b.reps ?? 0) - e1rm(a.weight ?? 0, a.reps ?? 0),
  )[0]
}

const minutes = (ms: number) => {
  const m = Math.round(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`
}

export function workoutCard(w: Workout, prs: Map<string, PRKind[]>): CardData {
  const u = getState().settings.unit
  const prCount = w.exercises.reduce((n, e) => n + e.sets.filter((s) => prs.has(s.id)).length, 0)
  return {
    eyebrow: fmtDate(w.startedAt, { weekday: 'long', month: 'long', day: 'numeric' }),
    title: w.name,
    stats: [
      { label: 'Time', value: minutes((w.endedAt || Date.now()) - w.startedAt) },
      { label: `Volume · ${u}`, value: fmtThousands(toDisplay(workoutVolume(w), u)) },
      { label: 'Sets', value: String(workoutSetCount(w)) },
      { label: 'PRs', value: String(prCount) },
    ],
    lines: w.exercises.flatMap((e) => {
      const info = exerciseInfo(e.exerciseId)
      const work = e.sets.filter((s) => s.done && s.type !== 'warmup')
      if (!work.length) return []
      const best = bestSet(work, info)
      return [{ name: `${work.length} × ${info.name}`, detail: setLabel(best, info, u), pr: work.some((s) => prs.has(s.id)) }]
    }),
    badge: prCount ? `${prCount} new PR${prCount > 1 ? 's' : ''}` : undefined,
  }
}

export function prCard(w: Workout, prs: Map<string, PRKind[]>): CardData | null {
  const u = getState().settings.unit
  const lines = w.exercises.flatMap((e) => {
    const info = exerciseInfo(e.exerciseId)
    return e.sets.filter((s) => prs.has(s.id)).map((s) => ({ name: info.name, detail: `${setLabel(s, info, u)} · ${prs.get(s.id)!.map((k) => PR_LABEL[k]).join(', ')}`, pr: true }))
  })
  if (!lines.length) return null
  return {
    eyebrow: fmtDate(w.startedAt, { weekday: 'long', month: 'long', day: 'numeric' }),
    title: lines.length > 1 ? `${lines.length} new personal records` : 'New personal record',
    stats: [],
    lines,
    badge: w.name,
  }
}

export function exerciseCard(id: string, rec: Records): CardData {
  const { workouts, settings } = getState()
  const u = settings.unit
  const info = exerciseInfo(id)
  const sessions = sessionsFor(workouts, id)
  const pts = [...sessions].reverse().map(({ sets }) => {
    const work = sets.filter((s) => s.type !== 'warmup')
    return info.type === 'weight' ? Math.max(...work.map((s) => e1rm(s.weight ?? 0, s.reps ?? 0))) : info.type === 'bodyweight' ? Math.max(...work.map((s) => s.reps ?? 0)) : Math.max(...work.map((s) => s.seconds ?? 0))
  })
  const first = sessions.at(-1)?.workout.startedAt
  const stats =
    info.type === 'weight'
      ? [
          { label: `Est. 1RM · ${u}`, value: rec.e1rm ? fmt(toDisplay(rec.e1rm.value, u)) : '–' },
          { label: `Heaviest · ${u}`, value: rec.weight ? `${fmt(toDisplay(rec.weight.value, u))}` : '–' },
          { label: 'Sessions', value: String(sessions.length) },
        ]
      : info.type === 'bodyweight'
        ? [{ label: 'Most reps', value: rec.reps ? String(rec.reps.value) : '–' }, { label: 'Sessions', value: String(sessions.length) }]
        : [{ label: 'Longest', value: rec.time ? fmtClock(rec.time.value) : '–' }, { label: 'Sessions', value: String(sessions.length) }]
  const gain = info.type === 'weight' && pts.length > 1 ? toDisplay(pts.at(-1)! - pts[0], u) : 0
  return {
    eyebrow: first ? `Since ${fmtDate(first, { month: 'short', day: 'numeric', year: 'numeric' })}` : 'Progress',
    title: info.name,
    stats,
    lines: [...rec.repMaxes.entries()].sort((a, b) => a[0] - b[0]).slice(0, 6).map(([reps, b]) => ({ name: `${reps}-rep best`, detail: `${fmtW(b.value, u)} ${u}` })),
    badge: gain > 0 ? `+${fmt(gain)} ${u} est. 1RM` : undefined,
    spark: pts.length > 1 ? pts : undefined,
  }
}

export function weekCard(): CardData {
  const { workouts, settings, mobility, recovery } = getState()
  const u = settings.unit
  const start = startOfWeek()
  const ws = workouts.filter((w) => w.startedAt >= start)
  const vol = ws.reduce((n, w) => n + workoutVolume(w), 0)
  const mins = ws.reduce((n, w) => n + (w.endedAt - w.startedAt), 0)
  const mob = Math.round(mobility.filter((m) => m.startedAt >= start).reduce((n, m) => n + m.seconds, 0) / 60)
  const rec = recovery.flatMap((d) => d.activities).filter((a) => a.at >= start).reduce((n, a) => n + a.minutes, 0)
  const streak = weekStreak(workouts)
  return {
    eyebrow: `Week of ${fmtDate(start, { month: 'long', day: 'numeric' })}`,
    title: 'My week in training',
    stats: [
      { label: 'Workouts', value: `${ws.length}/${settings.weeklyGoal}` },
      { label: `Volume · ${u}`, value: fmtThousands(toDisplay(vol, u)) },
      { label: 'Time lifting', value: minutes(mins) },
      { label: 'Week streak', value: String(streak) },
    ],
    lines: [
      ...ws.slice(0, 5).map((w) => ({ name: w.name, detail: fmtDate(w.startedAt, { weekday: 'short' }) })),
      ...(mob ? [{ name: 'Mobility', detail: `${mob} min` }] : []),
      ...(rec ? [{ name: 'Recovery work', detail: `${rec} min` }] : []),
    ],
    badge: ws.length >= settings.weeklyGoal ? 'Weekly goal hit' : undefined,
  }
}

export function routineCard(r: Routine): CardData {
  const u = getState().settings.unit
  return {
    eyebrow: 'Workout plan',
    title: r.name || 'My routine',
    stats: [
      { label: 'Exercises', value: String(r.exercises.length) },
      { label: 'Sets', value: String(r.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== 'warmup').length, 0)) },
    ],
    lines: r.exercises.map((e) => {
      const info = exerciseInfo(e.exerciseId)
      const sets = e.sets.filter((s) => s.type !== 'warmup')
      const reps = sets[0]?.reps
      return { name: info.name, detail: `${sets.length} × ${info.type === 'time' ? fmtClock(sets[0]?.seconds ?? 0) : reps ?? '–'}${sets[0]?.weight && info.type === 'weight' ? ` @ ${fmtW(sets[0].weight, u)}` : ''}` }
    }),
  }
}

export function mobilityCard(routineId: string, mins: number, moves: number): CardData {
  const r = ROUTINE_BY_ID.get(routineId)
  const st = getState()
  const days = new Set(st.mobility.map((m) => new Date(m.startedAt).toDateString())).size
  return {
    eyebrow: fmtDate(Date.now(), { weekday: 'long', month: 'long', day: 'numeric' }),
    title: r?.name ?? 'Mobility',
    stats: [
      { label: 'Minutes', value: String(mins) },
      { label: 'Moves', value: String(moves) },
      { label: 'Days of mobility', value: String(days) },
    ],
    lines: [],
    badge: r ? `${routineMinutes(r)} min guided routine` : undefined,
  }
}

/* ---------- drawing ---------- */

export type Template = 'dark' | 'light' | 'color' | 'sticker' | 'photo'
export type Format = 'story' | 'square'
export const ACCENTS = ['#4f7cff', '#ff5a36', '#19c37d', '#f5b40f', '#c04fff']

export const SIZE: Record<Format, [number, number]> = { story: [1080, 1920], square: [1080, 1080] }

const DISPLAY = '"Archivo", "Inter Variable", system-ui, sans-serif'
const BODY = '"Inter Variable", system-ui, sans-serif'

export async function fontsReady() {
  try {
    await Promise.all([document.fonts.load(`800 80px ${DISPLAY}`), document.fonts.load(`700 40px ${DISPLAY}`), document.fonts.load(`500 36px ${BODY}`)])
  } catch { /* draw with fallbacks */ }
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1)
  return t + '…'
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number) {
  const words = text.split(' ')
  const out: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (ctx.measureText(next).width <= max || !cur) cur = next
    else {
      out.push(cur)
      cur = w
    }
  }
  if (cur) out.push(cur)
  if (out.length > lines) {
    const kept = out.slice(0, lines)
    kept[lines - 1] = fit(ctx, out.slice(lines - 1).join(' '), max)
    return kept
  }
  return out
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function trophy(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x - s * 0.5, y - s * 0.5)
  ctx.lineTo(x + s * 0.5, y - s * 0.5)
  ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.1, x, y + s * 0.15)
  ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.1, x - s * 0.5, y - s * 0.5)
  ctx.fill()
  ctx.fillRect(x - s * 0.08, y + s * 0.1, s * 0.16, s * 0.25)
  ctx.fillRect(x - s * 0.3, y + s * 0.33, s * 0.6, s * 0.14)
  ctx.restore()
}

export interface DrawOpts {
  template: Template
  format: Format
  accent: string
  photo?: HTMLImageElement | null
}

export function drawCard(canvas: HTMLCanvasElement, d: CardData, o: DrawOpts) {
  const [W, H] = SIZE[o.format]
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const story = o.format === 'story'
  const P = 88
  const light = o.template === 'light'
  const fg = light ? '#0f1115' : '#ffffff'
  const muted = light ? 'rgba(15,17,21,0.6)' : 'rgba(255,255,255,0.72)'
  const panel = light ? 'rgba(15,17,21,0.06)' : 'rgba(255,255,255,0.09)'
  const hi = o.template === 'color' ? '#ffffff' : o.accent

  ctx.clearRect(0, 0, W, H)
  // background
  if (o.template === 'dark') {
    ctx.fillStyle = '#0b0d12'
    ctx.fillRect(0, 0, W, H)
    const g = ctx.createRadialGradient(W * 0.9, 0, 0, W * 0.9, 0, W * 1.1)
    g.addColorStop(0, o.accent + 'aa')
    g.addColorStop(1, o.accent + '00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  } else if (o.template === 'light') {
    ctx.fillStyle = '#f5f6f8'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = o.accent
    ctx.fillRect(0, 0, W, 18)
  } else if (o.template === 'color') {
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, o.accent)
    g.addColorStop(1, shade(o.accent, -0.45))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  } else if (o.template === 'photo') {
    ctx.fillStyle = '#111'
    ctx.fillRect(0, 0, W, H)
    if (o.photo) {
      const s = Math.max(W / o.photo.width, H / o.photo.height)
      const iw = o.photo.width * s
      const ih = o.photo.height * s
      ctx.drawImage(o.photo, (W - iw) / 2, (H - ih) / 2, iw, ih)
    }
    const g = ctx.createLinearGradient(0, H * 0.25, 0, H)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.85)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }

  const shadow = o.template === 'sticker' || o.template === 'photo'
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 3
  }

  // Sticker and photo cards keep only the headline numbers, stacked at the bottom or centre.
  if (o.template === 'sticker' || o.template === 'photo') {
    const stats = d.stats.slice(0, 4)
    const rows = Math.ceil(stats.length / 2)
    const blockH = 60 + 130 + rows * 170 + (d.badge ? 90 : 0)
    let y = o.template === 'sticker' ? (H - blockH) / 2 : H - P - blockH
    ctx.fillStyle = '#fff'
    ctx.font = `700 34px ${BODY}`
    ctx.fillText(fit(ctx, d.eyebrow.toUpperCase(), W - 2 * P), P, y + 34)
    ctx.font = `800 104px ${DISPLAY}`
    ctx.fillText(fit(ctx, d.title, W - 2 * P), P, y + 150)
    y += 200
    stats.forEach((s, i) => {
      const x = P + (i % 2) * ((W - 2 * P) / 2)
      const yy = y + Math.floor(i / 2) * 170
      ctx.font = `800 96px ${DISPLAY}`
      ctx.fillStyle = '#fff'
      ctx.fillText(fit(ctx, s.value, (W - 2 * P) / 2 - 20), x, yy + 90)
      ctx.font = `600 32px ${BODY}`
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillText(s.label, x, yy + 136)
    })
    y += rows * 170
    if (d.badge) badge(ctx, d.badge, P, y + 10, o.accent, '#fff')
    brand(ctx, W, o.template === 'sticker' ? y + (d.badge ? 120 : 30) : P + 40, '#fff', o.template === 'sticker' ? 'left' : 'right', P)
    return
  }

  // Measure first, so short cards sit in the middle of a story instead of at the top.
  const rowH = story ? 92 : 74
  const gap = 20
  const n = d.stats.length
  const cols = n >= 4 ? 2 : Math.max(1, n)
  const ch = story ? 210 : 150
  ctx.font = `800 ${story ? 120 : 92}px ${DISPLAY}`
  const tl = wrap(ctx, d.title, W - 2 * P, 2)
  const headH = (story ? 80 : 56) + tl.length * (story ? 122 : 94) + (d.badge ? (story ? 150 : 114) : story ? 60 : 46)
  const statsH = n ? Math.ceil(n / cols) * (ch + gap) + (story ? 30 : 16) : 0
  const sparkH = story && d.spark && d.spark.length > 1 ? 330 : 0
  const footer = H - P - 70
  const top = story ? 150 : 96
  const roomAll = Math.max(0, Math.floor((footer - top - headH - statsH - sparkH) / rowH))
  const lineCount = Math.min(d.lines.length, roomAll)
  const total = headH + statsH + sparkH + lineCount * rowH
  let y = story ? Math.max(top, Math.round((footer - total) / 2)) : top
  brand(ctx, W, H - P + 10, muted, 'left', P)
  y += story ? 36 : 30
  ctx.fillStyle = hi === '#ffffff' ? 'rgba(255,255,255,0.85)' : o.accent
  ctx.font = `700 ${story ? 36 : 30}px ${BODY}`
  ctx.fillText(fit(ctx, d.eyebrow.toUpperCase(), W - 2 * P), P, y)
  y += story ? 44 : 26
  ctx.fillStyle = fg
  ctx.font = `800 ${story ? 120 : 92}px ${DISPLAY}`
  for (const t of tl) {
    y += story ? 122 : 94
    ctx.fillText(t, P, y)
  }
  y += story ? 40 : 26
  if (d.badge) {
    badge(ctx, d.badge, P, y, o.template === 'color' ? '#ffffff' : o.accent, o.template === 'color' ? shade(o.accent, -0.3) : '#fff')
    y += story ? 110 : 88
  } else y += story ? 20 : 20

  // stats
  if (n) {
    const cw = (W - 2 * P - gap * (cols - 1)) / cols
    d.stats.forEach((s, i) => {
      const x = P + (i % cols) * (cw + gap)
      const yy = y + Math.floor(i / cols) * (ch + gap)
      ctx.fillStyle = panel
      roundRect(ctx, x, yy, cw, ch, 32)
      ctx.fill()
      ctx.fillStyle = fg
      let size = story ? (cols > 2 ? 76 : 88) : cols > 2 ? 62 : 72
      ctx.font = `800 ${size}px ${DISPLAY}`
      while (size > 36 && ctx.measureText(s.value).width > cw - 56) ctx.font = `800 ${(size -= 4)}px ${DISPLAY}`
      ctx.fillText(s.value, x + 30, yy + (story ? 28 : 20) + size)
      ctx.fillStyle = muted
      ctx.font = `600 ${story ? 32 : 26}px ${BODY}`
      ctx.fillText(fit(ctx, s.label, cw - 56), x + 30, yy + ch - (story ? 34 : 26))
    })
    y += statsH
  }

  // sparkline
  if (d.spark && d.spark.length > 1) {
    const h = sparkH ? 300 : 0
    if (h) {
      const min = Math.min(...d.spark)
      const max = Math.max(...d.spark)
      const sx = (i: number) => P + (i / (d.spark!.length - 1)) * (W - 2 * P)
      const sy = (v: number) => y + h - 20 - ((v - min) / (max - min || 1)) * (h - 40)
      ctx.strokeStyle = hi
      ctx.lineWidth = 10
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.beginPath()
      d.spark.forEach((v, i) => (i ? ctx.lineTo(sx(i), sy(v)) : ctx.moveTo(sx(i), sy(v))))
      ctx.stroke()
      ctx.fillStyle = hi
      ctx.beginPath()
      ctx.arc(sx(d.spark.length - 1), sy(d.spark.at(-1)!), 18, 0, Math.PI * 2)
      ctx.fill()
      y += h + 30
    }
  }

  // lines
  const room = Math.max(0, Math.floor((footer - y) / rowH))
  const show = d.lines.slice(0, d.lines.length > room ? Math.max(0, room - 1) : room)
  ctx.font = `600 ${story ? 40 : 34}px ${BODY}`
  for (const l of show) {
    y += rowH
    const right = l.detail
    ctx.font = `600 ${story ? 38 : 32}px ${BODY}`
    const rw = ctx.measureText(right).width
    ctx.fillStyle = muted
    ctx.textAlign = 'right'
    ctx.fillText(right, W - P, y)
    ctx.textAlign = 'left'
    ctx.fillStyle = fg
    ctx.font = `700 ${story ? 40 : 34}px ${BODY}`
    const nameMax = W - 2 * P - rw - 40 - (l.pr ? 60 : 0)
    const name = fit(ctx, l.name, nameMax)
    ctx.fillText(name, P, y)
    if (l.pr) trophy(ctx, P + ctx.measureText(name).width + 38, y - 14, story ? 40 : 34, o.template === 'color' ? '#fff' : '#f5b40f')
    ctx.fillStyle = panel
    ctx.fillRect(P, y + rowH * 0.36, W - 2 * P, 2)
  }
  if (d.lines.length > show.length && show.length) {
    y += rowH
    ctx.fillStyle = muted
    ctx.font = `600 ${story ? 36 : 30}px ${BODY}`
    ctx.fillText(`+ ${d.lines.length - show.length} more`, P, y)
  }
}

function brand(ctx: CanvasRenderingContext2D, W: number, y: number, color: string, align: 'left' | 'right', P: number) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `800 30px ${DISPLAY}`
  ctx.textAlign = align
  ctx.fillText('LIFT TRACKER', align === 'left' ? P : W - P, y)
  ctx.restore()
}

function badge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg: string) {
  ctx.save()
  ctx.shadowColor = 'transparent'
  ctx.font = `700 34px ${BODY}`
  const w = ctx.measureText(text).width + 64
  ctx.fillStyle = bg
  roundRect(ctx, x, y, w, 68, 34)
  ctx.fill()
  ctx.fillStyle = fg
  ctx.fillText(text, x + 32, y + 46)
  ctx.restore()
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16)
  const f = (c: number) => Math.round(Math.max(0, Math.min(255, c + (amt < 0 ? c * amt : (255 - c) * amt))))
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('')}`
}

/* ---------- plain-text versions ---------- */

export function cardText(d: CardData) {
  return [
    `${d.title} · ${d.eyebrow}`,
    d.stats.map((s) => `${s.label}: ${s.value}`).join(' · '),
    d.badge ?? '',
    '',
    ...d.lines.map((l) => `${l.pr ? '🏆 ' : '• '}${l.name}: ${l.detail}`),
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trim()
}

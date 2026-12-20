import { fresh, json, open, seal, whoopGet } from '../lib/whoop.mts'

interface Rec { created_at: string; score_state: string; score?: { recovery_score: number; resting_heart_rate: number; hrv_rmssd_milli: number; spo2_percentage?: number } }
interface Sleep {
  start: string; end: string; nap: boolean; score_state: string
  score?: { sleep_performance_percentage?: number; stage_summary?: { total_in_bed_time_milli: number; total_awake_time_milli: number; total_no_data_time_milli: number } }
}
interface Cycle { start: string; end: string | null; score_state: string; score?: { strain: number } }

/** Returns the last few weeks of WHOOP recovery, sleep and strain, plus a renewed connection key. */
export default async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const body = (await req.json().catch(() => ({}))) as { key?: string; days?: number }
  const tokens = body.key ? await open(body.key) : null
  if (!tokens) return json({ error: 'reconnect' }, 401)
  let t = await fresh(tokens)
  if (!t) return json({ error: 'reconnect' }, 401)
  const days = Math.min(60, Math.max(1, Number(body.days) || 14))
  const start = new Date(Date.now() - days * 864e5).toISOString()
  const load = (tk: NonNullable<typeof t>) => Promise.all([
    whoopGet<Rec>(tk, '/v2/recovery', { start }),
    whoopGet<Sleep>(tk, '/v2/activity/sleep', { start }),
    whoopGet<Cycle>(tk, '/v2/cycle', { start }),
  ])
  try {
    let data: Awaited<ReturnType<typeof load>>
    try {
      data = await load(t)
    } catch (e) {
      // WHOOP can reject an access token before its stated expiry: refresh once and try again.
      if ((e as { status?: number }).status !== 401) throw e
      const r = await fresh({ ...t, e: 0 })
      if (!r) return json({ error: 'reconnect' }, 401)
      t = r
      data = await load(t)
    }
    const [recs, sleeps, cycles] = data
    return json({
      key: await seal(t),
      recoveries: recs.filter((r) => r.score_state === 'SCORED' && r.score).map((r) => ({
        at: r.created_at, score: Math.round(r.score!.recovery_score), hrv: Math.round(r.score!.hrv_rmssd_milli), rhr: Math.round(r.score!.resting_heart_rate),
      })),
      sleeps: sleeps.filter((s) => !s.nap && s.score_state === 'SCORED' && s.score?.stage_summary).map((s) => {
        const st = s.score!.stage_summary!
        return { end: s.end, hours: Math.round(((st.total_in_bed_time_milli - st.total_awake_time_milli - st.total_no_data_time_milli) / 3.6e6) * 10) / 10, performance: s.score!.sleep_performance_percentage ?? null }
      }),
      cycles: cycles.filter((c) => c.score_state === 'SCORED' && c.score).map((c) => ({ start: c.start, strain: Math.round(c.score!.strain * 10) / 10 })),
    })
  } catch (e) {
    const status = (e as { status?: number }).status
    if (status === 401) return json({ error: 'reconnect' }, 401)
    return json({ error: 'whoop', status: status ?? 502, key: await seal(t!) }, 502)
  }
}

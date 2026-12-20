import { API, fresh, json, open } from '../lib/whoop.mts'

/** Revokes this app's access in WHOOP. */
export default async (req: Request) => {
  const body = (await req.json().catch(() => ({}))) as { key?: string }
  const tokens = body.key ? await open(body.key) : null
  const t = tokens ? await fresh(tokens) : null
  if (t) await fetch(`${API()}/v2/user/access`, { method: 'DELETE', headers: { authorization: `Bearer ${t.a}` } }).catch(() => {})
  return json({ ok: true })
}

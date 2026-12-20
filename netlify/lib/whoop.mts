/**
 * Server-side helpers for the WHOOP connection. The WHOOP client secret never leaves the server.
 * The user's WHOOP tokens are kept in an encrypted "connection key" that only this server can open;
 * the app stores the key and sends it back with each request, so no database is needed.
 */

const env = (k: string) => process.env[k] ?? ''

export const OAUTH = () => env('WHOOP_OAUTH_BASE') || 'https://api.prod.whoop.com/oauth/oauth2'
export const API = () => env('WHOOP_API_BASE') || 'https://api.prod.whoop.com/developer'
export const SCOPES = 'offline read:recovery read:sleep read:cycles'

export const clientId = () => env('WHOOP_CLIENT_ID')
const clientSecret = () => env('WHOOP_CLIENT_SECRET')
export const configured = () => !!clientId() && !!clientSecret()

export const redirectUri = (req: Request) => env('WHOOP_REDIRECT_URI') || new URL('/.netlify/functions/whoop-callback', req.url).toString()

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } })

/* ---------- the encrypted connection key ---------- */

export interface Tokens {
  r: string // refresh token
  a: string // access token
  e: number // access token expiry (ms)
}

const b64url = (b: Uint8Array) => Buffer.from(b).toString('base64url')
const unb64url = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'))

async function aesKey() {
  const secret = env('WHOOP_KEY_SECRET') || clientSecret()
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`lift-tracker-whoop|${secret}`))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export async function seal(t: Tokens): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(), new TextEncoder().encode(JSON.stringify(t))))
  const out = new Uint8Array(iv.length + ct.length)
  out.set(iv)
  out.set(ct, iv.length)
  return b64url(out)
}

export async function open(key: string): Promise<Tokens | null> {
  try {
    const raw = unb64url(key)
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, await aesKey(), raw.slice(12))
    const t = JSON.parse(new TextDecoder().decode(pt)) as Tokens
    return t && typeof t.r === 'string' ? t : null
  } catch {
    return null
  }
}

/* ---------- OAuth ---------- */

async function tokenRequest(params: Record<string, string>): Promise<Tokens | null> {
  const res = await fetch(`${OAUTH()}/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: clientId(), client_secret: clientSecret() }),
  })
  if (!res.ok) return null
  const j = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number }
  if (!j.access_token) return null
  return { a: j.access_token, r: j.refresh_token ?? params.refresh_token ?? '', e: Date.now() + (j.expires_in ?? 3600) * 1000 }
}

export const exchangeCode = (code: string, req: Request) =>
  tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(req) })

/** A usable access token, refreshing it when it is about to expire. */
export async function fresh(t: Tokens): Promise<Tokens | null> {
  if (t.a && t.e - Date.now() > 60_000) return t
  if (!t.r) return null
  return tokenRequest({ grant_type: 'refresh_token', refresh_token: t.r, scope: 'offline' })
}

/* ---------- data ---------- */

export async function whoopGet<T>(t: Tokens, path: string, query: Record<string, string>, pages = 4): Promise<T[]> {
  const out: T[] = []
  let next = ''
  for (let i = 0; i < pages; i++) {
    const u = new URL(`${API()}${path}`)
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v)
    u.searchParams.set('limit', '25')
    if (next) u.searchParams.set('nextToken', next)
    const res = await fetch(u, { headers: { authorization: `Bearer ${t.a}` } })
    if (res.status === 401) throw Object.assign(new Error('unauthorized'), { status: 401 })
    if (!res.ok) throw Object.assign(new Error(`WHOOP ${res.status}`), { status: res.status })
    const j = (await res.json()) as { records?: T[]; next_token?: string | null }
    out.push(...(j.records ?? []))
    next = j.next_token ?? ''
    if (!next) break
  }
  return out
}

/* ---------- cookies for the short sign-in round trip ---------- */

export function cookie(req: Request, name: string) {
  const m = (req.headers.get('cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))
  return m ? decodeURIComponent(m[1]) : ''
}
export const setCookie = (name: string, value: string, maxAge: number) =>
  `${name}=${encodeURIComponent(value)}; Path=/.netlify/functions; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`

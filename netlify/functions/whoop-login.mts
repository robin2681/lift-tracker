import { clientId, configured, OAUTH, redirectUri, SCOPES, setCookie } from '../lib/whoop.mts'

/** Starts the WHOOP sign-in. */
export default async (req: Request) => {
  if (!configured()) return Response.redirect(new URL('/#whoop-error=not-configured', req.url).toString(), 302)
  const state = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('hex')
  const u = new URL(`${OAUTH()}/auth`)
  u.searchParams.set('client_id', clientId())
  u.searchParams.set('redirect_uri', redirectUri(req))
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('scope', SCOPES)
  u.searchParams.set('state', state)
  return new Response(null, { status: 302, headers: { location: u.toString(), 'set-cookie': setCookie('whoop_state', state, 600), 'cache-control': 'no-store' } })
}

import { cookie, exchangeCode, seal, setCookie } from '../lib/whoop.mts'

/** WHOOP sends the person back here after they approve access. */
export default async (req: Request) => {
  const url = new URL(req.url)
  const back = (hash: string) =>
    new Response(null, { status: 302, headers: { location: new URL(`/#${hash}`, req.url).toString(), 'set-cookie': setCookie('whoop_state', '', 0), 'cache-control': 'no-store' } })
  const error = url.searchParams.get('error')
  if (error) return back(`whoop-error=${encodeURIComponent(error)}`)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  if (!code || !state || state !== cookie(req, 'whoop_state')) return back('whoop-error=state')
  const tokens = await exchangeCode(code, req)
  if (!tokens) return back('whoop-error=token')
  return back(`whoop=${await seal(tokens)}`)
}

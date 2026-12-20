import { useState } from 'react'
import { Copy, Link2, RefreshCw, Unplug } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/lib/toast'
import { connectionKey, connectWhoop, disconnectWhoop, syncWhoop, connectWithKey, useWhoop } from '@/lib/whoop'
import { cn } from '@/lib/utils'

export function ago(ts: number) {
  if (!ts) return 'not yet'
  const m = Math.round((Date.now() - ts) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}

const Mark = () => <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-black text-sm font-extrabold tracking-tight text-white ring-1 ring-white/15" aria-hidden>W</span>

/** Settings card: connect, sync, disconnect, and use the connection on another device. */
export function WhoopPanel() {
  const w = useWhoop()
  const [confirm, setConfirm] = useState(false)
  const [paste, setPaste] = useState<string | null>(null)

  return (
    <section className="space-y-3 rounded-2xl bg-card p-4">
      <div className="flex items-center gap-3">
        <Mark />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">WHOOP</h2>
          <p className="text-sm text-muted-foreground">
            {w.status === 'connected' ? (w.syncing ? 'Syncing…' : `Connected · synced ${ago(w.last)}`) : w.status === 'off' ? 'Not connected' : w.status === 'checking' ? 'Checking…' : 'Not set up on this version'}
          </p>
        </div>
        {w.status === 'connected' && <span className="size-2.5 rounded-full bg-emerald-400" aria-hidden />}
      </div>

      {w.status === 'unavailable' && (
        <p className="text-sm text-muted-foreground">
          Automatic WHOOP sync works on your own website version once it’s set up (see the WHOOP setup guide). Until then, type your WHOOP recovery % in the Recovery check-in.
        </p>
      )}

      {w.status === 'off' && (
        <>
          <p className="text-sm text-muted-foreground">Sign in once and your recovery %, HRV, resting heart rate, sleep and strain fill in automatically every day.</p>
          <Button size="lg" className="w-full" onClick={connectWhoop}><Link2 className="size-4" /> Connect WHOOP</Button>
        </>
      )}

      {w.status === 'connected' && (
        <>
          {w.error && <p className={cn('rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-300')}>{w.error === 'offline' ? 'Can’t reach the WHOOP service right now.' : w.error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" disabled={w.syncing} onClick={() => syncWhoop(14).then(() => toast({ title: 'WHOOP synced' }))}>
              <RefreshCw className={cn('size-4', w.syncing && 'animate-spin')} /> Sync now
            </Button>
            {confirm ? (
              <Button variant="destructive" onClick={() => { disconnectWhoop(); setConfirm(false); toast({ title: 'WHOOP disconnected', body: 'Data already synced stays in your log.' }) }}>
                Tap to confirm
              </Button>
            ) : (
              <Button variant="ghost" className="text-muted-foreground" onClick={() => setConfirm(true)}><Unplug className="size-4" /> Disconnect</Button>
            )}
          </div>
          <details className="rounded-lg bg-secondary/60 px-3 py-2 text-sm">
            <summary className="cursor-pointer font-semibold">Use WHOOP on another device</summary>
            <p className="mt-2 text-muted-foreground">On your other phone or computer, open your site, go to Settings → WHOOP → “I have a connection key” and paste this key. Treat it like a password. If one device stops syncing, just tap Connect WHOOP on it again.</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              onClick={() => navigator.clipboard.writeText(connectionKey()).then(() => toast({ title: 'Connection key copied' }), () => toast({ title: 'Couldn’t copy here' }))}
            >
              <Copy className="size-4" /> Copy connection key
            </Button>
          </details>
        </>
      )}

      {w.status === 'off' && (
        paste === null ? (
          <button className="text-sm font-semibold text-primary outline-none focus-visible:underline" onClick={() => setPaste('')}>I have a connection key</button>
        ) : (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (connectWithKey(paste)) toast({ title: 'WHOOP connected' })
              else toast({ title: 'That key doesn’t look right', body: 'Copy it again from your other device.' })
            }}
          >
            <Input aria-label="Connection key" placeholder="Paste connection key" value={paste} onChange={(e) => setPaste(e.target.value)} />
            <Button type="submit" disabled={!paste.trim()}>Use</Button>
          </form>
        )
      )}
    </section>
  )
}

/** One line on the Recovery tab. */
export function WhoopStatus() {
  const w = useWhoop()
  if (w.status === 'off')
    return (
      <button onClick={connectWhoop} className="flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring">
        <Mark />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Connect WHOOP</span>
          <span className="block truncate text-sm text-muted-foreground">Fill in recovery, HRV and sleep automatically</span>
        </span>
        <Link2 className="size-5 text-primary" />
      </button>
    )
  if (w.status !== 'connected') return null
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card py-2 pl-3 pr-1">
      <Mark />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">WHOOP connected</span>
        <span className="block truncate text-muted-foreground">{w.syncing ? 'Syncing…' : w.error ? 'Couldn’t sync just now' : `Synced ${ago(w.last)}`}</span>
      </span>
      <Button variant="ghost" size="icon" aria-label="Sync WHOOP now" disabled={w.syncing} onClick={() => syncWhoop(14)}>
        <RefreshCw className={cn('size-5', w.syncing && 'animate-spin')} />
      </Button>
    </div>
  )
}

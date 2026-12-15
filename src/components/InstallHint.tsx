import { useState } from 'react'
import { Share, SquarePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

const KEY = 'lifts.installHint'

/** On iPhone Safari (not yet installed, not embedded in another page), explain Add to Home Screen. */
export function InstallHint() {
  const [hidden, setHidden] = useState(() => {
    try {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
      const standalone = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches
      return !ios || standalone || window.top !== window.self || localStorage.getItem(KEY) === '1'
    } catch {
      return true
    }
  })
  if (hidden) return null
  const close = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* ignore */ }
    setHidden(true)
  }
  return (
    <div className="relative rounded-2xl border border-primary/40 bg-primary/10 p-4 pr-12">
      <Button variant="ghost" size="icon" aria-label="Dismiss" className="absolute right-1 top-1 text-muted-foreground" onClick={close}>
        <X className="size-5" />
      </Button>
      <div className="font-semibold">Put Lifts on your home screen</div>
      <ol className="mt-1.5 space-y-1 text-sm text-muted-foreground">
        <li className="flex items-center gap-1.5">1. Tap <Share className="inline size-4 text-primary" aria-label="Share" /> at the bottom of Safari</li>
        <li className="flex items-center gap-1.5">2. Choose <SquarePlus className="inline size-4 text-primary" /> <b className="text-foreground">Add to Home Screen</b></li>
      </ol>
      <p className="mt-1.5 text-xs text-muted-foreground">It opens full screen, works offline at the gym, and keeps your log on this iPhone.</p>
    </div>
  )
}

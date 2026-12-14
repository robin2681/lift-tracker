import { useLiveQuery } from 'dexie-react-hooks'
import { ChartLine } from 'lucide-react'
import { db } from '@/lib/db'

export default function ProgressScreen() {
  const count = useLiveQuery(() => db.sets.filter((s) => s.done).count())
  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight">Progress</h1>
      <div className="rounded-2xl bg-card p-8 text-center">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-primary/15 text-primary">
          <ChartLine className="size-8" />
        </div>
        <p className="font-semibold">Charts and personal records arrive in Phase 2</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
          Every set you log is already saved for them{count ? ` — ${count} so far` : ''}.
        </p>
      </div>
    </div>
  )
}

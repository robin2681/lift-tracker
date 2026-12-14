import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChartLine, ChevronUp, History, House } from 'lucide-react'
import { db, fmtDuration, getActiveWorkout } from '@/lib/db'
import { navigate, useNow, useRoute, type Route } from '@/lib/route'
import { cn } from '@/lib/utils'
import HomeScreen from '@/screens/Home'
import HistoryScreen from '@/screens/History'
import ProgressScreen from '@/screens/Progress'
import WorkoutScreen from '@/screens/Workout'

const TABS: { route: Route; label: string; Icon: typeof House }[] = [
  { route: 'home', label: 'Home', Icon: House },
  { route: 'history', label: 'History', Icon: History },
  { route: 'progress', label: 'Progress', Icon: ChartLine },
]

export default function App() {
  const route = useRoute()
  const active = useLiveQuery(getActiveWorkout)
  const [storageError, setStorageError] = useState(false)

  useEffect(() => {
    db.open().catch(() => setStorageError(true))
  }, [])

  if (storageError) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div className="max-w-sm space-y-2">
          <h1 className="font-display text-2xl font-bold">Storage is turned off</h1>
          <p className="text-muted-foreground">
            This browser blocked local storage (private mode can do this), so workouts can’t be saved. Open the app in a normal window.
          </p>
        </div>
      </div>
    )
  }

  if (route === 'workout') return <WorkoutScreen />

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col">
      <main className="flex-1 px-4 pb-40 pt-[max(20px,env(safe-area-inset-top))]">
        {route === 'home' && <HomeScreen />}
        {route === 'history' && <HistoryScreen />}
        {route === 'progress' && <ProgressScreen />}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto max-w-xl">
          {active && route !== 'home' && <ResumeBar name={active.name} startedAt={active.startedAt} />}
          <nav className="flex border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
            {TABS.map(({ route: r, label, Icon }) => (
              <a
                key={r}
                href={`#${r}`}
                aria-current={route === r ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium outline-none focus-visible:bg-secondary',
                  route === r ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <Icon className="size-6" strokeWidth={route === r ? 2.4 : 2} />
                {label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}

function ResumeBar({ name, startedAt }: { name: string; startedAt: number }) {
  const now = useNow()
  return (
    <button
      onClick={() => navigate('workout')}
      className="mx-3 mb-2 flex h-14 w-[calc(100%-24px)] items-center gap-3 rounded-lg bg-primary px-4 text-left text-primary-foreground shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <span className="size-2.5 animate-pulse rounded-full bg-white" />
      <span className="flex-1 truncate font-semibold">{name}</span>
      <span className="tabular-nums opacity-90">{fmtDuration(now - startedAt)}</span>
      <ChevronUp className="size-5" />
    </button>
  )
}

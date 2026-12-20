import { useEffect } from 'react'
import { BatteryCharging, ChartLine, ChevronUp, History, House, PersonStanding, Timer, Trophy } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { ExerciseDetail, WorkoutDetail } from '@/components/Details'
import { FormSheet, MoveSheet } from '@/components/FormGuide'
import { MobilityPlayer } from '@/components/MobilityPlayer'
import { BreathSession, RecoveryTimer } from '@/components/RecoveryPlayers'
import { RoutineEditor } from '@/components/RoutineEditor'
import { IncomingSheet, ShareSheet } from '@/components/ShareSheet'
import { OneRepMax, PlateCalculator } from '@/components/Tools'
import { useNow } from '@/lib/hooks'
import { navigate, useRoute, type Route } from '@/lib/route'
import { usePlayer } from '@/lib/player'
import { readIncoming } from '@/lib/routinelink'
import { closeSheet, openSheet, useSheets } from '@/lib/sheets'
import { useApp } from '@/lib/store'
import { useRest } from '@/lib/timer'
import { useToasts } from '@/lib/toast'
import { fmtClock } from '@/lib/units'
import { cn } from '@/lib/utils'
import HomeScreen from '@/screens/Home'
import HistoryScreen from '@/screens/History'
import MobilityScreen, { MobilityCheckSheet, MobilityRoutineSheet } from '@/screens/Mobility'
import ProgressScreen from '@/screens/Progress'
import RecoveryScreen, { ActivitySheet, CheckInSheet } from '@/screens/Recovery'
import SettingsScreen from '@/screens/Settings'
import WorkoutScreen from '@/screens/Workout'

const TABS: { route: Route; label: string; Icon: typeof House }[] = [
  { route: 'home', label: 'Home', Icon: House },
  { route: 'history', label: 'History', Icon: History },
  { route: 'mobility', label: 'Mobility', Icon: PersonStanding },
  { route: 'recovery', label: 'Recovery', Icon: BatteryCharging },
  { route: 'progress', label: 'Progress', Icon: ChartLine },
]

export default function App() {
  const route = useRoute()
  const { ready, active } = useApp()
  const playing = usePlayer()

  // A shared routine link (#r=…) opens a preview so it can be added in one tap.
  useEffect(() => {
    if (!ready) return
    const check = () => {
      const inc = readIncoming(location.hash)
      if (!inc) return
      history.replaceState(null, '', '#home')
      dispatchEvent(new HashChangeEvent('hashchange'))
      openSheet({ kind: 'incoming', inc })
    }
    check()
    addEventListener('hashchange', check)
    return () => removeEventListener('hashchange', check)
  }, [ready])

  if (!ready) return <div className="grid h-full place-items-center text-muted-foreground">Loading your log…</div>

  return (
    <>
      {route === 'workout' ? (
        <WorkoutScreen />
      ) : (
        <div className="mx-auto flex min-h-full max-w-xl flex-col">
          <main className="flex-1 px-4 pb-44 pt-[max(20px,env(safe-area-inset-top))]">
            {route === 'home' && <HomeScreen />}
            {route === 'history' && <HistoryScreen />}
            {route === 'mobility' && <MobilityScreen />}
            {route === 'recovery' && <RecoveryScreen />}
            {route === 'progress' && <ProgressScreen />}
            {route === 'settings' && <SettingsScreen />}
          </main>
          <div className="fixed inset-x-0 bottom-0 z-40">
            <div className="mx-auto max-w-xl">
              {active && route !== 'home' && <ResumeBar name={active.name} startedAt={active.startedAt} />}
              <nav className="flex border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label="Main">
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
      )}
      {playing?.kind === 'mobility' && <MobilityPlayer key={playing.id} routineId={playing.id} />}
      {playing?.kind === 'timer' && <RecoveryTimer key={playing.activity} activity={playing.activity} minutes={playing.minutes} />}
      {playing?.kind === 'breath' && <BreathSession key={playing.pattern} pattern={playing.pattern} minutes={playing.minutes} />}
      <SheetHost />
      <Toaster />
    </>
  )
}

function ResumeBar({ name, startedAt }: { name: string; startedAt: number }) {
  const now = useNow()
  const rest = useRest()
  return (
    <button
      onClick={() => navigate('workout')}
      className="mx-3 mb-2 flex h-14 w-[calc(100%-24px)] items-center gap-3 rounded-2xl bg-primary px-4 text-left text-primary-foreground shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <span className="size-2.5 animate-pulse rounded-full bg-white" />
      <span className="flex-1 truncate font-semibold">{name}</span>
      {rest ? (
        <span className="flex items-center gap-1 tabular-nums"><Timer className="size-4" /> {fmtClock((rest.endsAt - now) / 1000)}</span>
      ) : (
        <span className="tabular-nums opacity-90">{fmtClock((now - startedAt) / 1000)}</span>
      )}
      <ChevronUp className="size-5" />
    </button>
  )
}

function SheetHost() {
  const stack = useSheets()
  const top = stack.at(-1)
  const tall = top && (top.kind === 'exercise' || top.kind === 'workout' || top.kind === 'routine' || top.kind === 'form' || top.kind === 'mroutine' || top.kind === 'checkin' || top.kind === 'share')
  return (
    <Dialog open={!!top} onOpenChange={(o) => !o && closeSheet()}>
      <DialogContent
        key={stack.length}
        aria-describedby={undefined}
        className={cn('overflow-y-auto', tall ? 'h-[94dvh] sm:h-[88dvh] sm:max-w-lg' : 'max-h-[92dvh]')}
      >
        {top?.kind === 'exercise' && <ExerciseDetail id={top.id} />}
        {top?.kind === 'workout' && <WorkoutDetail id={top.id} />}
        {top?.kind === 'routine' && <RoutineEditor routine={top.routine} />}
        {top?.kind === 'plates' && <PlateCalculator kg={top.kg} />}
        {top?.kind === 'onerm' && <OneRepMax />}
        {top?.kind === 'form' && <FormSheet id={top.id} />}
        {top?.kind === 'move' && <MoveSheet id={top.id} />}
        {top?.kind === 'mroutine' && <MobilityRoutineSheet id={top.id} />}
        {top?.kind === 'mcheck' && <MobilityCheckSheet />}
        {top?.kind === 'checkin' && <CheckInSheet />}
        {top?.kind === 'share' && <ShareSheet target={top.target} />}
        {top?.kind === 'incoming' && <IncomingSheet inc={top.inc} />}
        {top?.kind === 'activity' && <ActivitySheet id={top.id} />}
      </DialogContent>
    </Dialog>
  )
}

function Toaster() {
  const toasts = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-3 pt-[max(12px,env(safe-area-inset-top))]" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'flex w-full max-w-sm items-center gap-3 rounded-2xl px-4 py-3 shadow-2xl ring-1',
            t.tone === 'pr' ? 'bg-primary text-primary-foreground ring-white/20' : 'bg-card ring-border',
          )}
        >
          {t.tone === 'pr' && <Trophy className="size-6 shrink-0" />}
          <div className="min-w-0">
            <div className="font-semibold">{t.title}</div>
            {t.body && <div className="text-sm opacity-85">{t.body}</div>}
          </div>
        </div>
      ))}
    </div>
  )
}

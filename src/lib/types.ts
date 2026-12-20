/** All weights are stored in kilograms and converted for display. */

export type ExerciseType = 'weight' | 'bodyweight' | 'time'
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'band' | 'other'
export type SetType = 'normal' | 'warmup' | 'drop' | 'failure'
export type Unit = 'lb' | 'kg'

export interface ExerciseInfo {
  id: string
  name: string
  muscle: string
  equipment: Equipment
  type: ExerciseType
  custom?: boolean
}

interface Base {
  id: string
  updatedAt: number
  deleted?: boolean
}

export interface SetEntry {
  id: string
  type: SetType
  weight: number | null // kg (added weight for bodyweight exercises)
  reps: number | null
  seconds: number | null
  rpe: number | null
  done: boolean
  doneAt: number
}

export interface WorkoutExercise {
  id: string
  exerciseId: string
  note: string
  restSec: number // 0 = no timer
  supersetId: string | null
  sets: SetEntry[]
}

export interface Workout extends Base {
  kind: 'workout'
  name: string
  startedAt: number
  endedAt: number // 0 while in progress
  notes: string
  routineId: string | null
  exercises: WorkoutExercise[]
}

export interface RoutineSet {
  type: SetType
  weight: number | null
  reps: number | null
  seconds: number | null
}

export interface RoutineExercise {
  id: string
  exerciseId: string
  restSec: number
  supersetId: string | null
  note: string
  sets: RoutineSet[]
}

export interface Routine extends Base {
  kind: 'routine'
  name: string
  notes: string
  exercises: RoutineExercise[]
  lastUsedAt: number
}

export interface CustomExercise extends Base, Omit<ExerciseInfo, 'id'> {
  kind: 'exercise'
}

export interface BodyEntry {
  date: string // YYYY-MM-DD, local
  kg: number
}

/** Body weight is kept one document per month so no document grows forever. */
export interface BodyMonth extends Base {
  kind: 'body'
  entries: BodyEntry[]
}

export interface Settings extends Base {
  kind: 'settings'
  unit: Unit
  defaultRest: number
  autoRest: boolean
  showRpe: boolean
  keepAwake: boolean
  sound: boolean
  vibrate: boolean
  weeklyGoal: number
  bar: Record<Unit, number>
  plates: Record<Unit, number[]>
  /** Your own form-video links, by exercise or mobility-move id. */
  videos: Record<string, string>
  mobilityCheck: MobilityCheck | null
}

/** Answers to the mobility self-check: 0 = good, 1 = a bit limited, 2 = tight. */
export interface MobilityCheck {
  at: number
  scores: Record<string, number>
}

/** One finished mobility routine. */
export interface MobilitySession extends Base {
  kind: 'mobility'
  routineId: string
  name: string
  startedAt: number
  seconds: number
  moves: number
}

export interface RecoveryActivity {
  id: string
  type: string // see ACTIVITIES in recovery.ts
  minutes: number
  at: number
}

/** One day of recovery: the morning check-in plus anything done to recover. */
export interface RecoveryDay extends Base {
  kind: 'recovery'
  date: string // YYYY-MM-DD, local
  sleepHours: number | null
  sleepQuality: number | null // 1 (poor) – 5 (great)
  energy: number | null // 1 (drained) – 5 (great)
  soreness: number | null // 1 (none) – 5 (very sore)
  stress: number | null // 1 (calm) – 5 (very stressed)
  whoop?: number | null // WHOOP recovery %, typed in or synced
  hrv?: number | null // ms, from WHOOP
  rhr?: number | null // resting heart rate, from WHOOP
  strain?: number | null // day strain 0–21, from WHOOP
  sleepPerf?: number | null // WHOOP sleep performance %
  whoopSynced?: boolean // filled in by WHOOP sync
  activities: RecoveryActivity[]
}

export type Doc = Workout | Routine | CustomExercise | BodyMonth | Settings | MobilitySession | RecoveryDay

export const DEFAULT_SETTINGS: Omit<Settings, 'id' | 'updatedAt'> = {
  kind: 'settings',
  unit: 'lb',
  defaultRest: 120,
  autoRest: true,
  showRpe: false,
  keepAwake: true,
  sound: true,
  vibrate: true,
  weeklyGoal: 3,
  bar: { lb: 45, kg: 20 },
  plates: { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] },
  videos: {},
  mobilityCheck: null,
}

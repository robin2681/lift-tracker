import type { Equipment, ExerciseInfo, ExerciseType } from './types'

export const MUSCLES = ['Chest', 'Back', 'Legs', 'Glutes', 'Shoulders', 'Biceps', 'Triceps', 'Core', 'Cardio', 'Other'] as const

type Row = [name: string, muscle: string, equipment: Equipment, type?: ExerciseType]

const ROWS: Row[] = [
  // Chest
  ['Bench Press', 'Chest', 'barbell'], ['Incline Bench Press', 'Chest', 'barbell'], ['Decline Bench Press', 'Chest', 'barbell'],
  ['Close-Grip Bench Press', 'Triceps', 'barbell'], ['Dumbbell Bench Press', 'Chest', 'dumbbell'],
  ['Incline Dumbbell Press', 'Chest', 'dumbbell'], ['Dumbbell Fly', 'Chest', 'dumbbell'], ['Cable Fly', 'Chest', 'cable'],
  ['Pec Deck', 'Chest', 'machine'], ['Machine Chest Press', 'Chest', 'machine'], ['Push-up', 'Chest', 'bodyweight', 'bodyweight'],
  ['Dip', 'Chest', 'bodyweight', 'bodyweight'],
  // Back
  ['Deadlift', 'Back', 'barbell'], ['Barbell Row', 'Back', 'barbell'], ['Pendlay Row', 'Back', 'barbell'],
  ['T-Bar Row', 'Back', 'barbell'], ['Dumbbell Row', 'Back', 'dumbbell'], ['Pull-up', 'Back', 'bodyweight', 'bodyweight'],
  ['Chin-up', 'Back', 'bodyweight', 'bodyweight'], ['Lat Pulldown', 'Back', 'cable'], ['Seated Cable Row', 'Back', 'cable'],
  ['Straight-Arm Pulldown', 'Back', 'cable'], ['Machine Row', 'Back', 'machine'], ['Back Extension', 'Back', 'bodyweight', 'bodyweight'],
  ['Rack Pull', 'Back', 'barbell'],
  // Legs
  ['Squat', 'Legs', 'barbell'], ['Front Squat', 'Legs', 'barbell'], ['Hack Squat', 'Legs', 'machine'],
  ['Leg Press', 'Legs', 'machine'], ['Goblet Squat', 'Legs', 'dumbbell'], ['Bulgarian Split Squat', 'Legs', 'dumbbell'],
  ['Walking Lunge', 'Legs', 'dumbbell'], ['Romanian Deadlift', 'Legs', 'barbell'], ['Dumbbell Romanian Deadlift', 'Legs', 'dumbbell'],
  ['Leg Extension', 'Legs', 'machine'], ['Lying Leg Curl', 'Legs', 'machine'], ['Seated Leg Curl', 'Legs', 'machine'],
  ['Standing Calf Raise', 'Legs', 'machine'], ['Seated Calf Raise', 'Legs', 'machine'], ['Step-up', 'Legs', 'dumbbell'],
  // Glutes
  ['Hip Thrust', 'Glutes', 'barbell'], ['Glute Bridge', 'Glutes', 'bodyweight', 'bodyweight'], ['Cable Kickback', 'Glutes', 'cable'],
  ['Hip Abduction', 'Glutes', 'machine'], ['Sumo Deadlift', 'Glutes', 'barbell'],
  // Shoulders
  ['Overhead Press', 'Shoulders', 'barbell'], ['Seated Dumbbell Press', 'Shoulders', 'dumbbell'], ['Arnold Press', 'Shoulders', 'dumbbell'],
  ['Machine Shoulder Press', 'Shoulders', 'machine'], ['Lateral Raise', 'Shoulders', 'dumbbell'], ['Cable Lateral Raise', 'Shoulders', 'cable'],
  ['Front Raise', 'Shoulders', 'dumbbell'], ['Rear Delt Fly', 'Shoulders', 'dumbbell'], ['Reverse Pec Deck', 'Shoulders', 'machine'],
  ['Face Pull', 'Shoulders', 'cable'], ['Upright Row', 'Shoulders', 'barbell'], ['Shrug', 'Back', 'dumbbell'],
  // Arms
  ['Barbell Curl', 'Biceps', 'barbell'], ['EZ-Bar Curl', 'Biceps', 'barbell'], ['Dumbbell Curl', 'Biceps', 'dumbbell'],
  ['Hammer Curl', 'Biceps', 'dumbbell'], ['Incline Dumbbell Curl', 'Biceps', 'dumbbell'], ['Preacher Curl', 'Biceps', 'machine'],
  ['Cable Curl', 'Biceps', 'cable'], ['Triceps Pushdown', 'Triceps', 'cable'], ['Overhead Cable Extension', 'Triceps', 'cable'],
  ['Skull Crusher', 'Triceps', 'barbell'], ['Dumbbell Overhead Extension', 'Triceps', 'dumbbell'], ['Bench Dip', 'Triceps', 'bodyweight', 'bodyweight'],
  // Core
  ['Plank', 'Core', 'bodyweight', 'time'], ['Side Plank', 'Core', 'bodyweight', 'time'], ['Hanging Leg Raise', 'Core', 'bodyweight', 'bodyweight'],
  ['Cable Crunch', 'Core', 'cable'], ['Crunch', 'Core', 'bodyweight', 'bodyweight'], ['Ab Wheel Rollout', 'Core', 'bodyweight', 'bodyweight'],
  ['Russian Twist', 'Core', 'bodyweight', 'bodyweight'], ['Dead Bug', 'Core', 'bodyweight', 'bodyweight'],
  // Conditioning
  ['Farmer’s Carry', 'Other', 'dumbbell'], ['Kettlebell Swing', 'Glutes', 'kettlebell'], ['Treadmill', 'Cardio', 'machine', 'time'],
  ['Rowing Machine', 'Cardio', 'machine', 'time'], ['Stationary Bike', 'Cardio', 'machine', 'time'], ['Jump Rope', 'Cardio', 'other', 'time'],
]

export const slug = (s: string) =>
  s.toLowerCase().replace(/’/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const LIBRARY: ExerciseInfo[] = ROWS.map(([name, muscle, equipment, type = 'weight']) => ({
  id: `x-${slug(name)}`,
  name,
  muscle,
  equipment,
  type,
}))

export const LIBRARY_BY_ID = new Map(LIBRARY.map((e) => [e.id, e]))

/** Match a name from another app ("Bench Press (Barbell)") to the built-in library. */
export function matchLibrary(name: string): ExerciseInfo | undefined {
  const base = slug(name.replace(/\(.*?\)/g, ''))
  const full = slug(name)
  return LIBRARY.find((e) => slug(e.name) === full) ?? LIBRARY.find((e) => slug(e.name) === base)
}

export const EQUIPMENT: { id: Equipment; label: string }[] = [
  { id: 'barbell', label: 'Barbell' },
  { id: 'dumbbell', label: 'Dumbbell' },
  { id: 'machine', label: 'Machine' },
  { id: 'cable', label: 'Cable' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'band', label: 'Band' },
  { id: 'other', label: 'Other' },
]

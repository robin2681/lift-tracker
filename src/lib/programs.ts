/** Ready-made routines anyone can copy into "My routines" and edit. Reps are targets. */
export interface Program {
  key: string
  name: string
  blurb: string
  exercises: { id: string; sets: number; reps: number | null; seconds?: number; rest: number }[]
}

export const PROGRAMS: Program[] = [
  {
    key: 'push', name: 'Push', blurb: 'Chest, shoulders, triceps',
    exercises: [
      { id: 'x-bench-press', sets: 4, reps: 6, rest: 180 },
      { id: 'x-overhead-press', sets: 3, reps: 8, rest: 150 },
      { id: 'x-incline-dumbbell-press', sets: 3, reps: 10, rest: 120 },
      { id: 'x-lateral-raise', sets: 3, reps: 15, rest: 60 },
      { id: 'x-triceps-pushdown', sets: 3, reps: 12, rest: 60 },
    ],
  },
  {
    key: 'pull', name: 'Pull', blurb: 'Back, rear delts, biceps',
    exercises: [
      { id: 'x-deadlift', sets: 3, reps: 5, rest: 180 },
      { id: 'x-pull-up', sets: 3, reps: 8, rest: 120 },
      { id: 'x-barbell-row', sets: 3, reps: 8, rest: 120 },
      { id: 'x-face-pull', sets: 3, reps: 15, rest: 60 },
      { id: 'x-hammer-curl', sets: 3, reps: 12, rest: 60 },
    ],
  },
  {
    key: 'legs', name: 'Legs', blurb: 'Quads, hamstrings, calves',
    exercises: [
      { id: 'x-squat', sets: 4, reps: 6, rest: 180 },
      { id: 'x-romanian-deadlift', sets: 3, reps: 8, rest: 150 },
      { id: 'x-leg-press', sets: 3, reps: 12, rest: 120 },
      { id: 'x-lying-leg-curl', sets: 3, reps: 12, rest: 60 },
      { id: 'x-standing-calf-raise', sets: 4, reps: 15, rest: 60 },
    ],
  },
  {
    key: 'full-a', name: 'Full body A', blurb: 'Three big lifts, three times a week',
    exercises: [
      { id: 'x-squat', sets: 5, reps: 5, rest: 180 },
      { id: 'x-bench-press', sets: 5, reps: 5, rest: 180 },
      { id: 'x-barbell-row', sets: 5, reps: 5, rest: 150 },
    ],
  },
  {
    key: 'full-b', name: 'Full body B', blurb: 'Alternate with A',
    exercises: [
      { id: 'x-squat', sets: 5, reps: 5, rest: 180 },
      { id: 'x-overhead-press', sets: 5, reps: 5, rest: 180 },
      { id: 'x-deadlift', sets: 1, reps: 5, rest: 180 },
    ],
  },
  {
    key: 'upper', name: 'Upper', blurb: 'Upper/lower split, day 1',
    exercises: [
      { id: 'x-incline-bench-press', sets: 3, reps: 8, rest: 150 },
      { id: 'x-lat-pulldown', sets: 3, reps: 10, rest: 120 },
      { id: 'x-seated-dumbbell-press', sets: 3, reps: 10, rest: 120 },
      { id: 'x-seated-cable-row', sets: 3, reps: 12, rest: 90 },
      { id: 'x-dumbbell-curl', sets: 2, reps: 12, rest: 60 },
      { id: 'x-overhead-cable-extension', sets: 2, reps: 12, rest: 60 },
    ],
  },
  {
    key: 'lower', name: 'Lower', blurb: 'Upper/lower split, day 2',
    exercises: [
      { id: 'x-front-squat', sets: 3, reps: 8, rest: 180 },
      { id: 'x-hip-thrust', sets: 3, reps: 10, rest: 120 },
      { id: 'x-bulgarian-split-squat', sets: 3, reps: 10, rest: 90 },
      { id: 'x-seated-leg-curl', sets: 3, reps: 12, rest: 60 },
      { id: 'x-plank', sets: 3, reps: null, seconds: 45, rest: 60 },
    ],
  },
]

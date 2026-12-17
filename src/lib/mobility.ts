/**
 * Mobility library. Hold times follow common guidance (ACSM and similar):
 *  - Before lifting: dynamic moves, about 30–45 s each (8–10 slow reps), 5–10 minutes in all.
 *    Long static holds just before heavy lifting can briefly reduce strength.
 *  - After lifting, or as a separate session: static holds of 30–60 s,
 *    building up to about 60 s in total per muscle group.
 *  - Foam rolling: 30–90 s per area.
 *  - Do it at least 2–3 days a week; a short daily routine works best.
 */

export type MoveKind = 'dynamic' | 'static' | 'foam' | 'activation'

export interface Move {
  id: string
  name: string
  kind: MoveKind
  area: string
  /** Seconds per side when `sides` is true. */
  sec: number
  sides?: boolean
  cues: string[]
}

const m = (id: string, name: string, kind: MoveKind, area: string, sec: number, sides: boolean, cues: string[]): Move =>
  ({ id: `m-${id}`, name, kind, area, sec, sides, cues })

export const MOVES: Move[] = [
  // Dynamic
  m('cat-cow', 'Cat-cow', 'dynamic', 'Spine', 40, false, ['On hands and knees, hands under shoulders', 'Breathe in: drop your belly and lift your chest', 'Breathe out: round your back up toward the ceiling', 'Move slowly, one segment at a time']),
  m('worlds-greatest', 'World’s greatest stretch', 'dynamic', 'Full body', 40, true, ['Step into a deep lunge, back knee down or up', 'Put the same-side hand down inside your front foot', 'Rotate and reach your other arm to the ceiling', 'Return and repeat slowly']),
  m('leg-swing-front', 'Leg swings: front to back', 'dynamic', 'Hips', 30, true, ['Hold a wall for balance', 'Swing one leg forward and back', 'Start small and let the swing grow', 'Keep your torso tall']),
  m('leg-swing-side', 'Leg swings: side to side', 'dynamic', 'Hips', 30, true, ['Face a wall and hold it', 'Swing one leg across your body and out to the side', 'Keep your hips facing the wall']),
  m('90-90', '90/90 hip switches', 'dynamic', 'Hips', 45, false, ['Sit with both knees bent at 90°, both feet on the floor', 'Rotate both knees to one side, then the other', 'Sit tall; use your hands behind you if needed']),
  m('arm-circles', 'Arm circles', 'dynamic', 'Shoulders', 30, false, ['Arms out to the sides', 'Small circles forward, growing bigger', 'Halfway through, reverse direction']),
  m('open-book', 'Open book', 'dynamic', 'Upper back', 40, true, ['Lie on your side, knees bent to 90°, arms out in front', 'Open your top arm across to the other side, following it with your eyes', 'Keep your knees together', 'Return and repeat slowly']),
  m('ankle-rocks', 'Knee-to-wall ankle rocks', 'dynamic', 'Ankles', 30, true, ['Face a wall, one foot a hand’s width from it', 'Keep your heel down and rock your knee to the wall', 'Move further back as it gets easy']),
  m('inchworm', 'Inchworm', 'dynamic', 'Full body', 40, false, ['Stand, hinge and put your hands on the floor', 'Walk your hands out to a plank', 'Walk your hands back toward your feet and stand', 'Bend your knees as much as you need']),
  m('squat-pry', 'Deep squat pry', 'dynamic', 'Hips', 45, false, ['Sit into your deepest squat, heels down', 'Use your elbows to gently push your knees out', 'Shift slowly side to side', 'Hold a post if you need balance']),
  m('cossack', 'Cossack squat', 'dynamic', 'Hips', 40, false, ['Wide stance, toes slightly out', 'Shift to one side, bending that knee and keeping the other leg straight', 'Alternate sides slowly']),
  m('thread-needle', 'Thread the needle', 'dynamic', 'Upper back', 40, true, ['On hands and knees', 'Slide one arm under your body, palm up, lowering that shoulder', 'Then open the same arm up toward the ceiling']),
  m('pass-through', 'Shoulder pass-through', 'dynamic', 'Shoulders', 30, false, ['Hold a band or stick with a wide grip', 'Raise it overhead and behind you with straight arms', 'Bring it back to the front', 'Widen your grip if your elbows bend']),
  // Activation
  m('band-pull-apart', 'Band pull-apart', 'activation', 'Upper back', 30, false, ['Hold a light band at chest height, arms straight', 'Pull the band apart until it touches your chest', 'Return slowly', 'No band? Do the same motion with empty hands and squeeze hard']),
  m('wall-slide', 'Wall slides', 'activation', 'Shoulders', 40, false, ['Back against a wall, arms in a goalpost shape', 'Slide your arms up while keeping them on the wall', 'Slide back down, squeezing your shoulder blades']),
  m('glute-bridge', 'Glute bridge', 'activation', 'Glutes', 30, false, ['On your back, knees bent, feet flat', 'Drive through your heels and lift your hips', 'Squeeze your glutes at the top for 2 seconds']),
  // Static
  m('couch', 'Couch stretch', 'static', 'Hip flexors & quads', 45, true, ['Kneel with one shin up against a wall or couch', 'Step the other foot forward into a lunge', 'Squeeze the back glute and stay tall', 'Use a cushion under your knee']),
  m('hip-flexor', 'Kneeling hip flexor stretch', 'static', 'Hip flexors', 45, true, ['Half-kneel with one knee down', 'Tuck your hips under and squeeze the back glute', 'Shift forward gently until you feel the front of the hip', 'Reach the same-side arm overhead for more']),
  m('pigeon', 'Pigeon stretch', 'static', 'Glutes', 60, true, ['From hands and knees, bring one knee forward behind your wrist', 'Slide the other leg straight back', 'Square your hips and lower your chest over the front leg', 'Use a cushion under your hip if it lifts']),
  m('figure-4', 'Figure-4 stretch', 'static', 'Glutes', 45, true, ['On your back, cross one ankle over the opposite knee', 'Pull the bottom thigh toward your chest', 'Keep your head and shoulders relaxed']),
  m('hamstring', 'Lying hamstring stretch', 'static', 'Hamstrings', 45, true, ['On your back, loop a towel or band around one foot', 'Raise the straight leg until you feel a stretch', 'Keep the other leg flat on the floor']),
  m('forward-fold', 'Seated forward fold', 'static', 'Hamstrings & back', 45, false, ['Sit with legs straight', 'Hinge from your hips and reach toward your toes', 'Bend your knees slightly if needed', 'Relax your neck']),
  m('butterfly', 'Butterfly stretch', 'static', 'Inner thighs', 45, false, ['Sit with the soles of your feet together', 'Hold your feet and sit tall', 'Let your knees drop; lean forward for more']),
  m('frog', 'Frog stretch', 'static', 'Inner thighs', 60, false, ['On hands and knees, widen your knees as far as is comfortable', 'Keep your ankles in line with your knees', 'Rock your hips back gently', 'Use cushions under your knees']),
  m('calf', 'Wall calf stretch', 'static', 'Calves', 45, true, ['Hands on a wall, one foot back', 'Keep the back heel down and that leg straight', 'Lean in until you feel the calf', 'Bend the back knee slightly to reach the lower calf']),
  m('deep-squat-hold', 'Deep squat hold', 'static', 'Hips & ankles', 60, false, ['Sit into a deep squat, heels down', 'Hold a post or doorframe if needed', 'Keep your chest up and breathe slowly']),
  m('childs-pose', 'Child’s pose', 'static', 'Back & lats', 60, false, ['Kneel, sit back on your heels', 'Reach your arms forward on the floor', 'Let your chest sink and breathe into your back']),
  m('doorway-pec', 'Doorway chest stretch', 'static', 'Chest', 30, true, ['Forearm on a doorframe, elbow at shoulder height', 'Step through gently until you feel the chest', 'Keep your shoulder down, away from your ear']),
  m('lat', 'Lat stretch', 'static', 'Lats', 40, true, ['Hold a doorframe or rack at hip height with one hand', 'Sit your hips back and away', 'Let your arm stretch long overhead', 'Breathe into your side']),
  m('cross-body', 'Cross-body shoulder stretch', 'static', 'Shoulders', 30, true, ['Bring one arm across your chest', 'Hold it above the elbow with the other hand', 'Keep your shoulder down']),
  m('triceps', 'Overhead triceps stretch', 'static', 'Triceps', 30, true, ['Reach one hand down your upper back', 'Gently press the elbow with the other hand', 'Stand tall without arching']),
  m('neck', 'Neck side stretch', 'static', 'Neck', 30, true, ['Sit or stand tall', 'Tilt one ear toward your shoulder', 'Rest the same-side hand lightly on your head for a little more', 'Keep the other shoulder down']),
  m('supine-twist', 'Lying twist', 'static', 'Lower back', 45, true, ['On your back, pull one knee across your body', 'Reach the other arm out to the side', 'Let your shoulders stay on the floor']),
  m('sphinx', 'Sphinx', 'static', 'Lower back', 45, false, ['Lie on your front, forearms on the floor under your shoulders', 'Lift your chest gently', 'Relax your glutes and breathe']),
  m('wrist', 'Wrist stretch', 'static', 'Wrists & forearms', 40, false, ['Kneel with palms on the floor, fingers pointing back toward you', 'Rock back gently', 'Then flip to the backs of your hands']),
  // Foam rolling
  m('roll-upper-back', 'Foam roll: upper back', 'foam', 'Upper back', 60, false, ['Roller under your shoulder blades, hands behind your head', 'Lift your hips and roll from mid-back to the top of your shoulders', 'Pause on tight spots and breathe']),
  m('roll-quads', 'Foam roll: quads', 'foam', 'Quads', 45, true, ['Lie face down with the roller under one thigh', 'Roll from above the knee to the hip', 'Turn slightly in and out to reach the sides']),
  m('roll-glutes', 'Foam roll: glutes', 'foam', 'Glutes', 45, true, ['Sit on the roller, cross one ankle over the other knee', 'Lean toward the crossed-leg side', 'Roll slowly over the glute']),
  m('roll-calves', 'Foam roll: calves', 'foam', 'Calves', 45, true, ['Roller under one calf, other leg on top for more pressure', 'Lift your hips and roll ankle to knee', 'Turn your foot in and out']),
  m('roll-lats', 'Foam roll: lats', 'foam', 'Lats', 45, true, ['Lie on your side, roller under your armpit, arm overhead', 'Roll slowly down to the bottom of your ribs']),
]

export const MOVE_BY_ID = new Map(MOVES.map((x) => [x.id, x]))

export type RoutineGroup = 'warmup' | 'cooldown' | 'focus' | 'daily'

export interface MobilityRoutine {
  id: string
  name: string
  group: RoutineGroup
  blurb: string
  /** Move id (without the `m-` prefix), optionally with a custom hold in seconds. */
  items: (string | [string, number])[]
  /** Areas from the mobility check that this routine helps. */
  helps?: string[]
}

export const ROUTINES: MobilityRoutine[] = [
  { id: 'r-warm-lower', name: 'Lower-body warm-up', group: 'warmup', blurb: 'Before squats, deadlifts and leg day', items: ['cat-cow', 'leg-swing-front', 'leg-swing-side', 'worlds-greatest', 'ankle-rocks', 'glute-bridge', 'squat-pry'] },
  { id: 'r-warm-upper', name: 'Upper-body warm-up', group: 'warmup', blurb: 'Before pressing, pulling and arm days', items: ['arm-circles', 'cat-cow', 'thread-needle', 'band-pull-apart', 'wall-slide', 'pass-through', 'inchworm'] },
  { id: 'r-warm-full', name: 'Full-body warm-up', group: 'warmup', blurb: 'Before a full-body session', items: ['cat-cow', 'inchworm', 'worlds-greatest', 'leg-swing-front', 'arm-circles', 'band-pull-apart', 'squat-pry'] },
  { id: 'r-cool-lower', name: 'Lower-body cool-down', group: 'cooldown', blurb: 'After leg day', items: ['hip-flexor', 'figure-4', 'hamstring', 'calf', 'butterfly', 'childs-pose'] },
  { id: 'r-cool-upper', name: 'Upper-body cool-down', group: 'cooldown', blurb: 'After push or pull days', items: ['doorway-pec', 'lat', 'cross-body', 'triceps', 'neck', 'childs-pose'] },
  { id: 'r-cool-full', name: 'Full-body cool-down', group: 'cooldown', blurb: 'After a full-body session', items: ['childs-pose', 'doorway-pec', 'hip-flexor', 'figure-4', 'hamstring', 'supine-twist'] },
  { id: 'r-daily', name: 'Daily 10', group: 'daily', blurb: 'A balanced routine for every day', items: ['cat-cow', 'worlds-greatest', '90-90', 'couch', 'hamstring', 'open-book', 'doorway-pec', 'childs-pose'] },
  { id: 'r-desk', name: 'Desk reset', group: 'daily', blurb: 'Undo a day of sitting', items: ['neck', 'doorway-pec', 'thread-needle', 'hip-flexor', 'supine-twist'], helps: ['posture'] },
  { id: 'r-bedtime', name: 'Wind down', group: 'daily', blurb: 'Slow, gentle holds before bed', items: [['childs-pose', 60], 'figure-4', 'supine-twist', ['butterfly', 60], ['hamstring', 45]] },
  { id: 'r-hips', name: 'Hip opener', group: 'focus', blurb: 'For deeper, more comfortable squats', items: ['90-90', 'cossack', 'couch', 'pigeon', 'frog', 'deep-squat-hold'], helps: ['hips'] },
  { id: 'r-hamstrings', name: 'Hamstrings & lower back', group: 'focus', blurb: 'For better hinging and toe touches', items: ['cat-cow', 'inchworm', 'hamstring', ['forward-fold', 60], 'supine-twist', 'sphinx'], helps: ['hamstrings'] },
  { id: 'r-shoulders', name: 'Shoulders & upper back', group: 'focus', blurb: 'For overhead pressing and posture', items: ['roll-upper-back', 'open-book', 'wall-slide', 'pass-through', 'lat', 'doorway-pec'], helps: ['shoulders', 'posture'] },
  { id: 'r-ankles', name: 'Ankles & calves', group: 'focus', blurb: 'For heels-down squats', items: ['roll-calves', 'ankle-rocks', ['calf', 60], 'deep-squat-hold'], helps: ['ankles'] },
  { id: 'r-recovery', name: 'Foam-roll recovery', group: 'focus', blurb: 'Roll out the big muscles on a rest day', items: ['roll-upper-back', 'roll-lats', 'roll-glutes', 'roll-quads', 'roll-calves', 'childs-pose'] },
  { id: 'r-deep', name: 'Full-body deep stretch', group: 'focus', blurb: 'A long session for rest days', items: ['cat-cow', 'worlds-greatest', ['couch', 60], 'pigeon', ['hamstring', 60], 'frog', ['lat', 45], 'doorway-pec', 'supine-twist', 'childs-pose'], helps: ['hips', 'hamstrings', 'shoulders'] },
]

export const ROUTINE_BY_ID = new Map(ROUTINES.map((r) => [r.id, r]))

export const GROUPS: { id: RoutineGroup; label: string }[] = [
  { id: 'warmup', label: 'Before you lift' },
  { id: 'cooldown', label: 'After you lift' },
  { id: 'daily', label: 'Every day' },
  { id: 'focus', label: 'Target an area' },
]

export const KIND_LABEL: Record<MoveKind, string> = { dynamic: 'Dynamic', static: 'Hold', foam: 'Foam roll', activation: 'Activation' }

/** Seconds of getting-ready time before each move in the player. */
export const READY_SEC = 5

export interface Step {
  move: Move
  sec: number // per side
  sides: boolean
}

export function stepsOf(r: MobilityRoutine): Step[] {
  return r.items.flatMap((it) => {
    const [key, sec] = typeof it === 'string' ? [it, undefined] : it
    const move = MOVE_BY_ID.get(`m-${key}`)
    return move ? [{ move, sec: sec ?? move.sec, sides: !!move.sides }] : []
  })
}

export const stepSeconds = (s: Step) => s.sec * (s.sides ? 2 : 1)
export const routineSeconds = (r: MobilityRoutine) => stepsOf(r).reduce((n, s) => n + stepSeconds(s) + READY_SEC, 0)
export const routineMinutes = (r: MobilityRoutine) => Math.max(1, Math.round(routineSeconds(r) / 60))

/** How long to do each kind of move. */
export const HOLD_GUIDE: { kind: MoveKind; time: string; when: string }[] = [
  { kind: 'dynamic', time: '30–45 s each', when: 'Before lifting: about 8–10 slow reps, 5–10 minutes in all.' },
  { kind: 'activation', time: '30 s each', when: 'Before lifting, to wake up the muscles you are about to train.' },
  { kind: 'static', time: '30–60 s each side', when: 'After lifting or on rest days. Aim for about 60 s in total per muscle.' },
  { kind: 'foam', time: '30–90 s per area', when: 'Before or after lifting, or on rest days.' },
]

/* ---------- self-check ---------- */

export interface CheckTest {
  id: string
  area: string
  name: string
  how: string
  options: [good: string, limited: string, tight: string]
}

export const CHECK: CheckTest[] = [
  { id: 'hamstrings', area: 'Hamstrings & lower back', name: 'Toe touch', how: 'Stand with straight knees and reach slowly toward your toes.', options: ['Palms or fingers flat on the floor', 'Fingertips reach my toes', 'I can’t reach my toes'] },
  { id: 'hips', area: 'Hips', name: 'Deep squat', how: 'Squat as low as you can with your feet shoulder-width and heels down.', options: ['Hips below knees, heels down, chest up', 'I get to about parallel', 'I can’t reach parallel or my heels lift'] },
  { id: 'ankles', area: 'Ankles', name: 'Knee to wall', how: 'Toes 10 cm (4 in) from a wall. Keep your heel down and push your knee to the wall.', options: ['My knee touches easily, both sides', 'It just touches, or only one side does', 'My knee can’t reach the wall'] },
  { id: 'shoulders', area: 'Shoulders', name: 'Wall reach', how: 'Stand with your back, head and lower back against a wall. Raise straight arms overhead.', options: ['My thumbs touch the wall, back stays flat', 'Close, but my back arches', 'My hands stop well short of the wall'] },
  { id: 'posture', area: 'Upper back & posture', name: 'Seated twist', how: 'Sit tall with arms crossed on your chest and turn your shoulders as far as you can each way.', options: ['About 45° or more both ways', 'Less on one side', 'Very little either way'] },
]

/** Focus routines ranked by the self-check: tightest areas first. */
export function recommend(scores: Record<string, number>): MobilityRoutine[] {
  const ranked = CHECK.map((t) => ({ id: t.id, s: scores[t.id] ?? 0 })).filter((t) => t.s > 0).sort((a, b) => b.s - a.s)
  const out: MobilityRoutine[] = []
  for (const t of ranked) {
    const r = ROUTINES.find((x) => x.helps?.[0] === t.id) ?? ROUTINES.find((x) => x.helps?.includes(t.id))
    if (r && !out.includes(r)) out.push(r)
  }
  return out
}

/** Which warm-up or cool-down suits a workout, from the muscles it trains. */
export function routineForMuscles(muscles: string[], when: 'warmup' | 'cooldown'): MobilityRoutine {
  const lower = muscles.filter((x) => x === 'Legs' || x === 'Glutes').length
  const upper = muscles.filter((x) => ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'].includes(x)).length
  const kind = lower && upper ? (lower >= upper * 2 ? 'lower' : upper >= lower * 2 ? 'upper' : 'full') : lower ? 'lower' : upper ? 'upper' : 'full'
  return ROUTINE_BY_ID.get(`r-${when === 'warmup' ? 'warm' : 'cool'}-${kind}`)!
}

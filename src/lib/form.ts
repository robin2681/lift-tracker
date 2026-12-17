import { slug } from './exercises'
import type { ExerciseInfo } from './types'

/**
 * Short coaching notes for each built-in exercise. Each list gives the steps in order,
 * then the common mistakes, which start with '!'.
 */
const NOTES: Record<string, string[]> = {
  // Chest
  'Bench Press': ['Lie with eyes under the bar, feet flat, shoulder blades squeezed back and down', 'Grip a little wider than shoulders, wrists stacked over elbows', 'Lower under control to your lower chest, elbows about 45–70° from your body', 'Drive your feet into the floor and press the bar up and slightly back over your shoulders', '!Bouncing the bar off your chest', '!Hips lifting off the bench', '!Elbows flared straight out at 90°'],
  'Incline Bench Press': ['Set the bench to 30–45°; keep shoulder blades pinned back', 'Grip slightly wider than shoulders', 'Lower to your upper chest, just below the collarbone', 'Press straight up over your shoulders', '!Bench set too steep, which turns it into a shoulder press', '!Losing your upper-back arch'],
  'Decline Bench Press': ['Hook your legs securely and set your shoulder blades back', 'Unrack with straight arms over your lower chest', 'Lower to the bottom of your chest', 'Press straight up', '!Lowering the bar toward your neck', '!Going without a spotter'],
  'Close-Grip Bench Press': ['Grip about shoulder width, not narrower', 'Keep elbows tucked close to your sides', 'Touch your lower chest', 'Press up by straightening your elbows hard', '!Hands so close that your wrists bend', '!Elbows flaring out'],
  'Dumbbell Bench Press': ['Kick the dumbbells up from your knees as you lie back', 'Shoulder blades back, dumbbells over your chest', 'Lower until they are level with your chest, elbows about 45°', 'Press up and slightly together without clanking them', '!Dropping the weights too low and straining the shoulder', '!Arching your lower back off the bench'],
  'Incline Dumbbell Press': ['Bench at 30–45°, dumbbells over your upper chest', 'Lower slowly to the sides of your upper chest', 'Press up in a slight arc', '!Bench too steep', '!Short, bouncing reps'],
  'Dumbbell Fly': ['Start with dumbbells over your chest, palms facing, elbows slightly bent', 'Open your arms in a wide arc until you feel a stretch across the chest', 'Keep the same elbow bend throughout', 'Squeeze back up as if hugging a tree', '!Straightening the arms so it turns into a press', '!Lowering past a comfortable shoulder stretch'],
  'Cable Fly': ['Set pulleys at chest height and take a staggered stance', 'Slight bend in the elbows, chest up', 'Bring your hands together in front of your chest in an arc', 'Return slowly until you feel a stretch', '!Bending and straightening the elbows', '!Leaning far forward and using body weight'],
  'Pec Deck': ['Seat height so handles line up with mid-chest', 'Back flat against the pad', 'Bring the handles together and squeeze for a moment', 'Open slowly to a comfortable stretch', '!Letting the stack slam', '!Shoulders rolling forward'],
  'Machine Chest Press': ['Seat height so handles are at mid-chest', 'Shoulder blades back against the pad', 'Press out without locking hard', 'Return slowly until hands are beside the chest', '!Shoulders shrugging up toward the ears', '!Half reps'],
  'Push-up': ['Hands just wider than shoulders, body in a straight line head to heels', 'Brace your abs and squeeze your glutes', 'Lower until your chest is a fist from the floor, elbows about 45°', 'Push the floor away to straight arms', '!Hips sagging', '!Head poking forward', '!Elbows flared to 90°'],
  'Dip': ['Start at the top with straight arms and shoulders down', 'Lean forward slightly for chest, stay upright for triceps', 'Lower until your upper arms are about parallel to the floor', 'Press back up to straight arms', '!Dropping too deep and straining the front of the shoulder', '!Shoulders shrugging up'],
  // Back
  'Deadlift': ['Bar over mid-foot, feet hip-width', 'Hinge down and grip just outside your legs', 'Chest up, back flat, pull the slack out of the bar', 'Push the floor away and stand tall, bar dragging up your legs', 'Lower by pushing your hips back first', '!Rounding your lower back', '!Bar drifting away from your legs', '!Jerking the bar off the floor'],
  'Barbell Row': ['Hinge to about 45° with a flat back and soft knees', 'Grip slightly wider than shoulders', 'Pull the bar to your lower ribs, elbows back', 'Lower under control without your torso moving', '!Standing up more with every rep', '!Using momentum to swing the weight'],
  'Pendlay Row': ['Torso about parallel to the floor, bar on the floor at the start of each rep', 'Back flat and braced', 'Pull explosively to your lower chest', 'Return the bar to the floor and reset', '!Lifting with your back instead of your arms and lats', '!Rounding the back'],
  'T-Bar Row': ['Straddle the bar with a flat back, chest up', 'Pull the handle toward your chest', 'Squeeze your shoulder blades together at the top', 'Lower until your arms are straight', '!Jerking the weight with your hips', '!Rounding the lower back'],
  'Dumbbell Row': ['One hand and knee on a bench, back flat', 'Let the dumbbell hang straight down', 'Pull it toward your hip, elbow close to your side', 'Lower slowly to a full stretch', '!Twisting your torso to lift', '!Pulling toward your shoulder instead of your hip'],
  'Pull-up': ['Overhand grip just wider than shoulders, start from a dead hang', 'Pull your shoulders down, then pull your chest toward the bar', 'Get your chin over the bar', 'Lower all the way to straight arms', '!Half reps', '!Kicking or swinging', '!Shrugging your shoulders up at the top'],
  'Chin-up': ['Underhand grip about shoulder width, dead hang', 'Pull your chest toward the bar, elbows down and in', 'Chin over the bar', 'Lower all the way to straight arms', '!Not going all the way down', '!Swinging'],
  'Lat Pulldown': ['Thighs locked under the pads, grip slightly wider than shoulders', 'Lean back slightly, chest up', 'Pull the bar to your upper chest, elbows down', 'Return slowly until your arms are straight', '!Leaning far back and rowing it', '!Pulling the bar behind your neck'],
  'Seated Cable Row': ['Sit tall, knees soft, chest up', 'Pull the handle to your lower ribs', 'Squeeze your shoulder blades together', 'Reach forward slowly to a stretch without rounding', '!Rocking your torso back and forth', '!Shrugging'],
  'Straight-Arm Pulldown': ['Stand facing the cable, slight hinge, arms nearly straight', 'Pull the bar down in an arc to your thighs', 'Squeeze your lats at the bottom', 'Return slowly to head height', '!Bending the elbows into a pushdown', '!Moving your torso'],
  'Machine Row': ['Chest against the pad, arms straight', 'Pull the handles toward your sides', 'Squeeze shoulder blades together', 'Return slowly', '!Chest leaving the pad', '!Short reps'],
  'Back Extension': ['Pad just below your hip bones, feet locked', 'Lower your torso with a flat back', 'Raise until your body is in a straight line', '!Hyperextending (leaning back) at the top', '!Rounding to get extra range'],
  'Rack Pull': ['Bar set at or just below the knee', 'Set up like a deadlift: flat back, chest up', 'Drive your hips forward to stand tall', 'Lower with control', '!Leaning back at the top', '!Rounding the back'],
  // Legs
  'Squat': ['Bar on your upper back, feet shoulder-width, toes turned out a little', 'Big breath and brace your abs', 'Sit down and back, knees tracking over your toes', 'Go as deep as you can keep a flat back, ideally thighs at or below parallel', 'Drive up through your whole foot', '!Knees caving in', '!Heels lifting', '!Chest collapsing forward'],
  'Front Squat': ['Bar on the front of your shoulders, elbows high', 'Feet shoulder-width, brace hard', 'Sit straight down between your heels', 'Drive up leading with your elbows', '!Elbows dropping so the bar rolls forward', '!Rounding the upper back'],
  'Hack Squat': ['Back flat on the pad, feet shoulder-width in the middle of the platform', 'Lower until thighs are at least parallel', 'Press through your whole foot', '!Heels lifting', '!Locking your knees hard at the top'],
  'Leg Press': ['Back and hips flat against the pad', 'Feet shoulder-width in the middle of the platform', 'Lower until your knees are around 90° without your hips curling up', 'Press through your whole foot', '!Lower back rounding off the pad', '!Locking the knees out hard'],
  'Goblet Squat': ['Hold one dumbbell or kettlebell at your chest', 'Feet a little wider than shoulders', 'Sit down between your heels, elbows inside your knees', 'Stand up tall', '!Chest dropping', '!Heels lifting'],
  'Bulgarian Split Squat': ['Rear foot on a bench, front foot about two feet ahead', 'Lower straight down until the front thigh is about parallel', 'Keep your front knee in line with your toes', 'Drive up through the front heel', '!Front foot too close', '!Pushing off the back leg'],
  'Walking Lunge': ['Step forward into a long stride', 'Lower until both knees are about 90°, back knee near the floor', 'Push through the front heel and step through', '!Front knee caving in', '!Steps too short'],
  'Romanian Deadlift': ['Stand tall holding the bar, soft knees', 'Push your hips back, bar sliding down your thighs', 'Lower until you feel a strong hamstring stretch, usually mid-shin', 'Drive your hips forward to stand', '!Rounding your back to reach lower', '!Bending the knees into a squat'],
  'Dumbbell Romanian Deadlift': ['Dumbbells in front of your thighs, soft knees', 'Push your hips back, weights close to your legs', 'Lower to a strong hamstring stretch', 'Squeeze your glutes to stand', '!Rounding your back', '!Dumbbells drifting forward'],
  'Leg Extension': ['Knee lined up with the machine pivot, pad on the lower shin', 'Straighten your legs fully', 'Pause briefly and lower slowly', '!Swinging the weight up', '!Hips lifting off the seat'],
  'Lying Leg Curl': ['Pad just above the heels, knees just off the bench edge', 'Curl your heels toward your glutes', 'Lower slowly to almost straight', '!Hips lifting off the bench', '!Dropping the weight'],
  'Seated Leg Curl': ['Pad on the lower calf, thigh pad snug', 'Curl your heels under you', 'Return slowly', '!Short reps', '!Letting the stack slam'],
  'Standing Calf Raise': ['Balls of your feet on the edge, legs straight', 'Lower your heels to a deep stretch and pause', 'Rise as high as you can and squeeze', '!Bouncing', '!Bending the knees to help'],
  'Seated Calf Raise': ['Pad on the lower thighs, balls of feet on the platform', 'Lower to a deep stretch and pause', 'Push up as high as you can', '!Bouncing at the bottom', '!Short reps'],
  'Step-up': ['Whole foot on a knee-height box', 'Lean slightly forward and drive through the top heel', 'Stand tall on the box, then lower under control', '!Pushing off the bottom leg', '!Knee caving in'],
  // Glutes
  'Hip Thrust': ['Upper back on a bench, bar padded over your hips', 'Feet flat, about shoulder-width, shins vertical at the top', 'Tuck your chin and drive your hips up', 'Squeeze your glutes hard at the top', '!Arching your lower back instead of using your hips', '!Feet too far forward or back'],
  'Glute Bridge': ['Lie on your back, knees bent, feet flat', 'Press through your heels to lift your hips', 'Squeeze your glutes at the top, body in a straight line', 'Lower slowly', '!Arching your lower back', '!Pushing through your toes'],
  'Cable Kickback': ['Ankle strap on, hold the frame, slight forward lean', 'Kick your leg back with a nearly straight knee', 'Squeeze your glute at the end', 'Return slowly', '!Arching your lower back to swing the leg higher', '!Using momentum'],
  'Hip Abduction': ['Sit tall with pads on the outside of your knees', 'Push your knees apart', 'Pause, then return slowly', '!Letting the weights slam', '!Rocking your torso'],
  'Sumo Deadlift': ['Wide stance, toes turned out, bar over mid-foot', 'Grip inside your knees, chest up', 'Push your knees out and the floor away', 'Lock out by squeezing your glutes', '!Hips shooting up first', '!Knees caving in'],
  // Shoulders
  'Overhead Press': ['Bar on your front shoulders, grip just wider than shoulders', 'Squeeze glutes and abs', 'Press straight up, moving your head back then through', 'Finish with the bar over your mid-foot', '!Leaning far back', '!Pressing the bar out in front'],
  'Seated Dumbbell Press': ['Back against a near-upright bench', 'Dumbbells at shoulder height, palms forward', 'Press up and slightly in', 'Lower to ear level', '!Arching off the back pad', '!Short reps'],
  'Arnold Press': ['Start with dumbbells in front, palms facing you', 'Rotate your palms forward as you press up', 'Reverse the rotation on the way down', '!Rushing the rotation', '!Arching your back'],
  'Machine Shoulder Press': ['Seat so handles start at shoulder height', 'Press up without locking hard', 'Lower slowly', '!Lower back arching off the pad', '!Shrugging'],
  'Lateral Raise': ['Dumbbells at your sides, slight bend in the elbows', 'Raise out to the sides until arms are level with your shoulders', 'Lead with your elbows', 'Lower slowly', '!Swinging the weights', '!Shrugging your shoulders up'],
  'Cable Lateral Raise': ['Cable low, handle in the far hand', 'Raise your arm out to shoulder height', 'Lower slowly across your body', '!Leaning far away', '!Shrugging'],
  'Front Raise': ['Dumbbells in front of your thighs', 'Raise straight ahead to shoulder height', 'Lower slowly', '!Swinging with your back', '!Raising above shoulder height'],
  'Rear Delt Fly': ['Hinge forward with a flat back, arms hanging', 'Raise the dumbbells out to the sides, elbows soft', 'Squeeze the back of your shoulders', '!Using momentum', '!Squeezing your shoulder blades too hard instead of using the rear delts'],
  'Reverse Pec Deck': ['Chest against the pad, handles at shoulder height', 'Sweep your arms back in an arc', 'Pause, then return slowly', '!Shrugging', '!Bending the elbows a lot'],
  'Face Pull': ['Rope at upper-chest height, thumbs toward you', 'Pull toward your face, hands ending beside your ears', 'Rotate so your knuckles point back', '!Leaning back', '!Pulling down to your chest'],
  'Upright Row': ['Grip about shoulder-width', 'Pull the bar up your body, elbows leading', 'Stop when elbows reach shoulder height', '!Grip too narrow', '!Pulling above shoulder height if it pinches'],
  'Shrug': ['Stand tall, dumbbells at your sides', 'Lift your shoulders straight up toward your ears', 'Pause and lower slowly', '!Rolling your shoulders', '!Bending your elbows'],
  // Arms
  'Barbell Curl': ['Stand tall, grip shoulder-width, elbows at your sides', 'Curl the bar up by bending your elbows', 'Squeeze, then lower slowly', '!Swinging with your back', '!Elbows drifting forward'],
  'EZ-Bar Curl': ['Grip the angled part of the bar, elbows at your sides', 'Curl up and squeeze', 'Lower slowly to straight arms', '!Swinging', '!Half reps'],
  'Dumbbell Curl': ['Palms forward, elbows at your sides', 'Curl up, turning the pinky slightly up', 'Lower slowly', '!Swinging', '!Letting elbows travel forward'],
  'Hammer Curl': ['Palms facing each other', 'Curl up keeping your wrist neutral', 'Lower slowly', '!Swinging', '!Elbows moving'],
  'Incline Dumbbell Curl': ['Bench at about 45°, arms hanging straight down', 'Curl up without moving your upper arm', 'Lower slowly to a full stretch', '!Shoulders rolling forward', '!Cutting the bottom short'],
  'Preacher Curl': ['Armpits snug against the pad', 'Curl up without lifting your elbows', 'Lower slowly, nearly to straight', '!Dropping fast to the bottom', '!Lifting your elbows off the pad'],
  'Cable Curl': ['Stand close to a low cable, elbows at your sides', 'Curl up and squeeze', 'Lower slowly', '!Leaning back', '!Elbows drifting forward'],
  'Triceps Pushdown': ['Elbows pinned to your sides, slight forward lean', 'Push down until your arms are straight', 'Squeeze, then let your forearms rise to about 90°', '!Elbows flaring or moving forward', '!Leaning over the weight'],
  'Overhead Cable Extension': ['Face away from the cable, rope overhead', 'Elbows pointing forward, close to your head', 'Straighten your arms overhead', 'Lower behind your head to a stretch', '!Elbows flaring wide', '!Arching your lower back'],
  'Skull Crusher': ['Lie on a bench, bar over your shoulders', 'Bend only at the elbows, lowering toward your forehead or just behind your head', 'Straighten back up', '!Elbows flaring out', '!Upper arms swinging'],
  'Dumbbell Overhead Extension': ['Hold one dumbbell overhead with both hands', 'Lower behind your head, elbows pointing up', 'Straighten back up', '!Elbows flaring', '!Arching your back'],
  'Bench Dip': ['Hands on the bench edge, legs out in front', 'Lower until elbows reach about 90°', 'Press back up', '!Going too deep and straining the shoulders', '!Hips drifting far from the bench'],
  // Core
  'Plank': ['Forearms under shoulders, body in a straight line', 'Squeeze glutes and brace abs', 'Breathe normally and hold', '!Hips sagging', '!Hips piked high'],
  'Side Plank': ['Elbow under your shoulder, feet stacked', 'Lift your hips into a straight line', 'Hold without rolling forward or back', '!Hips dropping', '!Shoulder shrugging toward your ear'],
  'Hanging Leg Raise': ['Dead hang, shoulders engaged', 'Curl your pelvis up to raise your legs', 'Lower slowly without swinging', '!Swinging', '!Only lifting the legs without curling the pelvis'],
  'Cable Crunch': ['Kneel facing the cable, rope beside your head', 'Curl your ribs toward your hips', 'Return slowly to a stretch', '!Pulling with your arms', '!Sitting your hips back instead of crunching'],
  'Crunch': ['Lie with knees bent, hands lightly by your head', 'Curl your shoulders off the floor', 'Lower slowly', '!Pulling on your neck', '!Using momentum'],
  'Ab Wheel Rollout': ['Kneel with the wheel under your shoulders', 'Brace and roll forward as far as you can keep a flat back', 'Pull back with your abs', '!Lower back sagging', '!Going too far too soon'],
  'Russian Twist': ['Sit leaning back slightly, chest up', 'Rotate your torso side to side', 'Move your shoulders, not just your arms', '!Rounding your back', '!Rushing'],
  'Dead Bug': ['Lie on your back, arms up, knees over hips at 90°', 'Press your lower back into the floor', 'Lower the opposite arm and leg slowly, then switch', '!Lower back lifting off the floor', '!Holding your breath'],
  // Conditioning
  'Farmer’s Carry': ['Pick up heavy weights with a flat back', 'Stand tall, shoulders down and back', 'Walk with short, steady steps', '!Leaning to one side', '!Shrugging'],
  'Kettlebell Swing': ['Hike the bell back between your legs with a flat back', 'Snap your hips forward to float the bell to chest height', 'Let it fall and hinge again', '!Squatting instead of hinging', '!Lifting with your arms'],
  'Treadmill': ['Stand tall and look ahead', 'Land with your feet under your hips', 'Hold the rails only to get on and off', '!Holding the rails the whole time', '!Overstriding'],
  'Rowing Machine': ['Drive with your legs first', 'Then lean back slightly and pull the handle to your lower ribs', 'Return arms, then body, then legs', '!Pulling with your arms first', '!Rounding your back'],
  'Stationary Bike': ['Seat height: knee slightly bent at the bottom of the pedal stroke', 'Keep your upper body relaxed', 'Push and pull smoothly through the whole circle', '!Seat too low', '!Bouncing in the saddle'],
  'Jump Rope': ['Elbows close to your sides', 'Turn the rope with your wrists', 'Small hops on the balls of your feet', '!Jumping too high', '!Swinging with your whole arm'],
}

const GENERIC = [
  'Set up in a stable position before every set',
  'Move through the full range you can control',
  'Lower the weight slowly, over about 2–3 seconds',
  'Stop the set when your form starts to break',
  '!Using momentum to finish reps',
]

const BY_ID = new Map(Object.entries(NOTES).map(([name, notes]) => [`x-${slug(name)}`, notes]))

export interface FormGuide {
  steps: string[]
  mistakes: string[]
  generic: boolean
}

export function formFor(info: ExerciseInfo): FormGuide {
  const notes = BY_ID.get(info.id)
  const list = notes ?? GENERIC
  return {
    steps: list.filter((n) => !n.startsWith('!')),
    mistakes: list.filter((n) => n.startsWith('!')).map((n) => n.slice(1)),
    generic: !notes,
  }
}

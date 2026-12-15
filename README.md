# Lift tracker

A mobile-first weightlifting log built to feel like the best paid gym apps. React + Vite + Tailwind v4 + shadcn/ui-style components.
Local-first: every change is saved on the device (IndexedDB) instantly. When it runs as a Claude artifact it also syncs to your private
cloud space, so the same log is on every device.

## Features (the best of Strong, Hevy, JEFIT, Fitbod, Boostcamp and similar apps)

**Logging (fast path)**
- Custom number pad with −/+ steps (5 lb / 2.5 kg; ±1 rep; ±15 s), Next → Log set. No phone keyboard covering the screen.
- Sets pre-filled from last session; "Previous" column (tap to copy); one tap on ✓ logs a set.
- Set types: warm-up (W), drop (D), failure (F); optional RPE column.
- Automatic rest timer per exercise (sound + vibration, ±15 s, skip; no rest between drop sets or inside a superset).
- Supersets, exercise notes, workout notes, reorder, replace, warm-up set generator, plate calculator.
- Next-weight suggestions (double progression) with one-tap Apply.
- Live PR detection (heaviest, est. 1RM, set volume, most reps, longest) with a celebration toast.
- Keeps the screen awake during a workout; workout survives reloads and continues on another device.

**Routines** – create/edit routines (sets, target reps, rest, supersets), 7 starter routines (Push / Pull / Legs, Full body A/B, Upper / Lower),
save any workout as a routine, offer to update the routine when you changed it.

**History** – month calendar, workout cards with PR badges, full detail, edit past workouts, repeat, copy as text, delete.

**Progress** – 12-week volume / workouts / sets / time, sets per muscle (7 / 30 days), body weight log + chart,
per-exercise page with est. 1RM / heaviest / volume charts, records, rep records (1–12) and full history.

**Settings** – lb/kg (converts everything), default rest, sounds, weekly goal, bar weight and plates you own,
1RM and plate calculators, custom exercises, export backup (JSON) / sets (CSV), import a backup or a workout CSV
from another app (Strong- and Hevy-style columns), erase all data.

## Run it

```bash
npm install
npm run dev          # add --host to open it on your phone over Wi-Fi
npm run build        # installable, offline PWA in dist/
npm run build:single # one self-contained index.html in dist-single/ (used for the Claude artifact)
```

## Code map

- `src/lib/store.ts` – documents, IndexedDB, Phase 1 migration, cloud sync (newest `updatedAt` wins per document)
- `src/lib/actions.ts` – start/finish workouts, routines, body weight, settings
- `src/lib/stats.ts` – PRs, records, suggestions, warm-ups, weekly and muscle summaries
- `src/lib/io.ts` – CSV/JSON export and import
- `src/screens/` – Home, Workout (active session + keypad), History, Progress, Settings
- `src/components/` – exercise picker, detail sheets, routine editor, charts, tools, ui primitives

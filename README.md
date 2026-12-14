# Lift tracker

A mobile-first weightlifting log. React + Vite + Tailwind v4 + shadcn/ui-style components, with data stored on the device in IndexedDB (Dexie). Installable as a PWA and works offline.

## Run it

```bash
npm install
npm run dev          # open the printed URL (add --host to open it on your phone over Wi-Fi)
npm run build        # installable PWA in dist/
npm run build:single # one self-contained index.html in dist-single/
```

## Layout

- `src/lib/db.ts`: data model (exercises, workouts, entries, sets), queries and mutations
- `src/screens/`: Home, Workout (active session), History, Progress
- `src/components/ui/`: shadcn/ui components (button, input, dialog)

## Phase 1 (done)
- Bottom tab bar: Home / History / Progress
- Home: big Start / Resume workout button, this week's stats, recent workouts
- Active workout: searchable exercise picker (create your own), set rows with weight / reps / ✓,
  previous session's numbers pre-filled, "Last" hint, live timer, finish summary, discard
- History: list of finished workouts with per-set details

## Next
Rest timer, progress charts & PRs, templates, lb/kg toggle.

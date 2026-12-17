import { useState } from 'react'
import { CircleAlert, ExternalLink, Link2, PlayCircle, Timer, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { updateSettings } from '@/lib/actions'
import { EQUIPMENT } from '@/lib/exercises'
import { formFor } from '@/lib/form'
import { KIND_LABEL, MOVE_BY_ID } from '@/lib/mobility'
import { exerciseInfo, useApp } from '@/lib/store'
import { toast } from '@/lib/toast'

/* ---------- video links ---------- */

export const searchUrl = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/)
  return m ? m[1] : null
}

function normalise(raw: string): string | null {
  const s = raw.trim()
  if (!s) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
    return u.hostname.includes('.') ? u.toString() : null
  } catch {
    return null
  }
}

/** Plays the person's own saved video, or offers form videos to watch and save. */
export function VideoBox({ id, name, query }: { id: string; name: string; query: string }) {
  const { settings } = useApp()
  const saved = settings.videos?.[id] ?? ''
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const yt = saved ? youtubeId(saved) : null

  function save() {
    const url = normalise(draft)
    if (!url) return toast({ title: 'That doesn’t look like a link', body: 'Copy the video’s link and paste it here.' })
    updateSettings({ videos: { ...settings.videos, [id]: url } })
    setEditing(false)
    setDraft('')
    toast({ title: 'Video saved', body: youtubeId(url) ? 'It plays right here from now on.' : 'Tap it any time to watch.' })
  }
  function clear() {
    const { [id]: _, ...rest } = settings.videos ?? {}
    updateSettings({ videos: rest })
  }

  return (
    <div className="space-y-2">
      {yt ? (
        <div className="overflow-hidden rounded-xl bg-black ring-1 ring-border">
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0&playsinline=1&modestbranding=1`}
            title={`${name} video`}
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            loading="lazy"
          />
        </div>
      ) : saved ? (
        <a href={saved} target="_blank" rel="noopener noreferrer" className="flex h-14 items-center gap-3 rounded-xl bg-primary px-4 font-semibold text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-white">
          <PlayCircle className="size-6" /> <span className="flex-1">Watch my saved video</span> <ExternalLink className="size-4 opacity-80" />
        </a>
      ) : (
        <a href={searchUrl(query)} target="_blank" rel="noopener noreferrer" className="flex h-14 items-center gap-3 rounded-xl bg-primary px-4 font-semibold text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-white">
          <PlayCircle className="size-6" /> <span className="flex-1">Watch form videos</span> <ExternalLink className="size-4 opacity-80" />
        </a>
      )}

      {editing ? (
        <form className="space-y-2 rounded-xl bg-secondary p-3" onSubmit={(e) => { e.preventDefault(); save() }}>
          <label htmlFor={`video-${id}`} className="block text-sm text-muted-foreground">
            Found a video you like? Tap <b className="text-foreground">Share → Copy link</b> in YouTube, then paste it here. YouTube links play right inside the app.
          </label>
          <div className="flex gap-2">
            <Input id={`video-${id}`} autoFocus inputMode="url" placeholder="https://youtu.be/…" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <Button type="submit" disabled={!draft.trim()}>Save</Button>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => { setDraft(saved); setEditing(true) }}>
            <Link2 className="size-4" /> {saved ? 'Change video' : 'Save my own video'}
          </Button>
          {saved && (
            <>
              {yt && (
                <Button asChild variant="ghost" size="sm">
                  <a href={saved} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" /> Open in YouTube</a>
                </Button>
              )}
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={clear}>
                <Trash2 className="size-4" /> Remove
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- lifting form ---------- */

export function FormGuide({ id }: { id: string }) {
  const info = exerciseInfo(id)
  const guide = formFor(info)
  return (
    <div className="space-y-5">
      <VideoBox id={id} name={info.name} query={`${info.name} proper form`} />
      <section>
        <h3 className="mb-2 font-display font-bold">{guide.generic ? 'Good form for any lift' : 'How to do it'}</h3>
        <ol className="space-y-2">
          {guide.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold tabular-nums">{i + 1}</span>
              <span className="pt-0.5 leading-snug">{s}</span>
            </li>
          ))}
        </ol>
      </section>
      {guide.mistakes.length > 0 && (
        <section>
          <h3 className="mb-2 font-display font-bold">Avoid</h3>
          <ul className="space-y-1.5">
            {guide.mistakes.map((s, i) => (
              <li key={i} className="flex gap-2.5 leading-snug">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" /> {s}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-xs text-muted-foreground">General coaching cues, not medical advice. Stop if anything hurts.</p>
    </div>
  )
}

export function FormSheet({ id }: { id: string }) {
  const info = exerciseInfo(id)
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle className="text-2xl">{info.name}</DialogTitle>
        <DialogDescription>{info.muscle} · {EQUIPMENT.find((e) => e.id === info.equipment)?.label}</DialogDescription>
      </DialogHeader>
      <FormGuide id={id} />
    </div>
  )
}

/* ---------- mobility move ---------- */

export function MoveSheet({ id }: { id: string }) {
  const move = MOVE_BY_ID.get(id)
  if (!move) return null
  const q = move.kind === 'foam' ? `${move.name} technique` : `${move.name} how to`
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle className="text-2xl">{move.name}</DialogTitle>
        <DialogDescription>{move.area} · {KIND_LABEL[move.kind]}</DialogDescription>
      </DialogHeader>
      <div className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-3">
        <Timer className="size-5 text-primary" />
        <span className="font-semibold">{move.sec} seconds{move.sides ? ' each side' : ''}</span>
        <span className="text-sm text-muted-foreground">{move.kind === 'static' ? '· breathe slowly, ease deeper' : move.kind === 'foam' ? '· pause on tight spots' : '· slow, controlled reps'}</span>
      </div>
      <VideoBox id={move.id} name={move.name} query={q} />
      <section>
        <h3 className="mb-2 font-display font-bold">How to do it</h3>
        <ol className="space-y-2">
          {move.cues.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold tabular-nums">{i + 1}</span>
              <span className="pt-0.5 leading-snug">{s}</span>
            </li>
          ))}
        </ol>
      </section>
      <p className="text-xs text-muted-foreground">Stretch to mild tension, never pain. Stop if anything hurts.</p>
    </div>
  )
}

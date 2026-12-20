import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Check, Copy, Download, Ellipsis, ImagePlus, Link as LinkIcon, Mail, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/switch'
import { addIncoming, routineLink, type Incoming } from '@/lib/routinelink'
import { useAnalysis } from '@/lib/hooks'
import { saveFile } from '@/lib/io'
import {
  ACCENTS, cardText, drawCard, exerciseCard, fontsReady, mobilityCard, prCard, routineCard, weekCard, workoutCard, type CardData, type Format, type Template,
} from '@/lib/sharecard'
import { closeSheet, type ShareTarget } from '@/lib/sheets'
import { captionFor, isPhone, PLATFORMS, type Platform } from '@/lib/social'
import { getDoc, useApp } from '@/lib/store'
import { toast } from '@/lib/toast'
import type { Workout } from '@/lib/types'
import { cn } from '@/lib/utils'

const TEMPLATES: { id: Template; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'color', label: 'Color' },
  { id: 'light', label: 'Light' },
  { id: 'sticker', label: 'Sticker' },
  { id: 'photo', label: 'Photo' },
]

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No image'))), 'image/png'))

const TITLES: Record<ShareTarget['type'], string> = {
  workout: 'Share workout', exercise: 'Share progress', week: 'Share your week', routine: 'Share routine', mobility: 'Share session',
}

export function ShareSheet({ target }: { target: ShareTarget }) {
  useApp() // redraw if data changes
  const { prs, records } = useAnalysis()
  const workout = target.type === 'workout' ? getDoc<Workout>(target.id) : undefined
  const prData = useMemo(() => (workout ? prCard(workout, prs) : null), [workout, prs])
  const [view, setView] = useState<'summary' | 'prs'>('summary')

  const data: CardData | null = useMemo(() => {
    switch (target.type) {
      case 'workout': return workout ? (view === 'prs' && prData ? prData : workoutCard(workout, prs)) : null
      case 'exercise': return exerciseCard(target.id, records.get(target.id) ?? { repMaxes: new Map() })
      case 'week': return weekCard()
      case 'routine': return routineCard(target.routine)
      case 'mobility': return mobilityCard(target.routineId, target.mins, target.moves)
    }
  }, [target, workout, view, prData, prs, records])

  const [template, setTemplate] = useState<Template>('dark')
  const [format, setFormat] = useState<Format>('story')
  const [accent, setAccent] = useState(ACCENTS[0])
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [busy, setBusy] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const link = target.type === 'routine' ? routineLink(target.routine) : ''
  const canCopyImage = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write

  // Keep a ready-made image, so every share button works instantly within the tap.
  const blobRef = useRef<Blob | null>(null)
  useEffect(() => {
    let live = true
    blobRef.current = null
    fontsReady().then(() => {
      if (!live || !data || !canvas.current) return
      drawCard(canvas.current, data, { template, format, accent, photo })
      canvas.current.toBlob((b) => { if (live) blobRef.current = b }, 'image/png')
    })
    return () => { live = false }
  }, [data, template, format, accent, photo])

  const [caption, setCaption] = useState('')
  useEffect(() => { if (data) setCaption(captionFor(data, link)) }, [data, link])
  const phone = useMemo(isPhone, [])

  function pickPhoto(f: File | undefined) {
    if (!f) return
    const img = new Image()
    img.onload = () => {
      setPhoto(img)
      setTemplate('photo')
    }
    img.src = URL.createObjectURL(f)
  }

  const name = `${(data?.title ?? 'lift').replace(/[^\w]+/g, '-').toLowerCase()}.png`

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast({ title: 'Couldn’t do that here', body: 'Try Save image instead.' })
    } finally {
      setBusy(false)
    }
  }

  const shareImage = () =>
    run(async () => {
      const blob = blobRef.current ?? (await toBlob(canvas.current!))
      const file = new File([blob], name, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: caption })
      } else {
        await saveFile(name, blob, 'image/png')
        toast({ title: 'Image saved', body: 'Post it from your photos or files.' })
      }
    })
  const saveImage = () => run(async () => { await saveFile(name, await toBlob(canvas.current!), 'image/png'); toast({ title: 'Image saved' }) })
  const copyImage = () =>
    run(async () => {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(canvas.current!) })])
      toast({ title: 'Image copied', body: template === 'sticker' ? 'Paste it onto a photo in your Instagram story.' : 'Paste it into any app.' })
    })
  const copyText = () => run(async () => { await navigator.clipboard.writeText(data ? cardText(data) + (link ? `\n\n${link}` : '') : ''); toast({ title: 'Copied as text' }) })
  const shareLink = () =>
    run(async () => {
      const text = `Try my routine “${data?.title}” in Lift Tracker`
      if (navigator.share) await navigator.share({ title: data?.title, text, url: link })
      else {
        await navigator.clipboard.writeText(link)
        toast({ title: 'Link copied' })
      }
    })

  function shareTo(p: Platform) {
    const blob = blobRef.current
    if (!blob) return toast({ title: 'One moment', body: 'The image is still being made. Try again.' })
    const file = new File([blob], name, { type: 'image/png' })
    const canFiles = !!navigator.canShare?.({ files: [file] })
    const copyImage = () => {
      try {
        return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(() => true, () => false)
      } catch {
        return Promise.resolve(false)
      }
    }
    const copyCaption = () => navigator.clipboard?.writeText(caption).catch(() => {})
    const viaSheet = () => {
      copyCaption()
      navigator.share({ files: [file], text: caption }).catch((e) => {
        if ((e as Error).name !== 'AbortError') toast({ title: 'Couldn’t open the share menu', body: 'Tap Save, then post the image from your photos.' })
      })
      toast({ title: `Choose ${p.name}`, body: 'Tap it in the share menu. Your caption is copied, ready to paste.' })
    }

    if (p.route === 'story') {
      copyImage()
      location.href = 'instagram://story-camera'
      toast({ title: 'Opening Instagram Stories', body: 'Your card is copied: tap the sticker Instagram offers, or tap and hold → Paste.' })
      return
    }
    if (p.id === 'facebook' && link) {
      window.open(p.url!(caption, link), '_blank', 'noopener')
      return
    }
    if (p.route === 'sheet' || ((p.id === 'messages' || p.id === 'email') && phone && canFiles)) {
      if (canFiles && phone) return viaSheet()
      // On a computer: save the image, copy the caption and open the site to upload it.
      saveFile(name, blob, 'image/png').catch(() => {})
      copyCaption()
      if (p.web) window.open(p.web, '_blank', 'noopener')
      toast({ title: 'Image saved', body: `Upload it in ${p.name}. Your caption is copied.` })
      return
    }
    // Open the app's composer with the caption, with the image on the clipboard to paste.
    copyImage().then((ok) => toast({ title: `Opening ${p.name}`, body: ok ? 'Your image is copied: tap and hold in the post, then Paste.' : 'Tap Save first to attach the image from your photos.' }))
    const url = p.url!(caption, link)
    if (/^(sms|mailto):/.test(url)) location.href = url
    else window.open(url, '_blank', 'noopener')
  }

  if (!data) return <p className="py-10 text-center text-muted-foreground">Nothing to share.</p>

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="text-2xl">{TITLES[target.type]}</DialogTitle>
        <DialogDescription>Pick a style, check the caption, then tap where to post it.</DialogDescription>
      </DialogHeader>

      {prData && <Segmented label="Card" value={view} onChange={setView} options={[{ value: 'summary', label: 'Workout summary' }, { value: 'prs', label: 'Personal records' }]} />}

      <div className={cn('mx-auto overflow-hidden rounded-2xl ring-1 ring-border', template === 'sticker' && 'bg-[conic-gradient(#2a2f3a_25%,#1b1f27_0_50%,#2a2f3a_0_75%,#1b1f27_0)] bg-[length:24px_24px]')}>
        <canvas
          ref={canvas}
          aria-label={`Preview: ${data.title}`}
          role="img"
          className={cn('block', format === 'story' ? 'h-[min(46dvh,440px)] w-auto' : 'h-auto w-[min(100%,340px)]')}
          style={{ aspectRatio: format === 'story' ? '9 / 16' : '1 / 1' }}
        />
      </div>

      <div className="space-y-3">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Style">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={template === t.id}
              onClick={() => (t.id === 'photo' && !photo ? fileInput.current?.click() : setTemplate(t.id))}
              className={cn('flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring', template === t.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')}
            >
              {t.id === 'photo' && <Camera className="size-4" />}
              {t.label}
            </button>
          ))}
        </div>
        <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2" role="radiogroup" aria-label="Accent color">
            {ACCENTS.map((c) => (
              <button
                key={c}
                role="radio"
                aria-checked={accent === c}
                aria-label={`Color ${c}`}
                onClick={() => setAccent(c)}
                className="grid size-8 place-items-center rounded-full outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                style={{ background: c }}
              >
                {accent === c && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
          <Segmented label="Size" value={format} onChange={setFormat} options={[{ value: 'story', label: 'Story' }, { value: 'square', label: 'Post' }]} className="w-40" />
        </div>
        {template === 'photo' && (
          <Button variant="secondary" size="sm" onClick={() => fileInput.current?.click()}>
            <ImagePlus className="size-4" /> {photo ? 'Change photo' : 'Choose a photo'}
          </Button>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="share-caption" className="text-sm font-semibold">Caption</label>
        <textarea
          id="share-caption"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={4}
          className="w-full resize-none rounded-xl border border-input bg-secondary/60 px-3 py-2 text-[15px] leading-snug outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <section aria-labelledby="share-to">
        <h3 id="share-to" className="mb-2 text-sm font-semibold">Share to</h3>
        <div className="grid grid-cols-4 gap-x-2 gap-y-3">
          {PLATFORMS.filter((p) => phone || !p.phoneOnly).map((p) => (
            <button key={p.id} onClick={() => shareTo(p)} disabled={busy} className="flex flex-col items-center gap-1.5 rounded-xl py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95">
              <span className="grid size-14 place-items-center rounded-2xl text-lg font-extrabold shadow-sm ring-1 ring-white/10" style={{ background: p.bg, color: p.fg ?? '#fff' }} aria-hidden>
                {p.id === 'messages' ? <MessageCircle className="size-6 fill-current" /> : p.id === 'email' ? <Mail className="size-6" /> : p.mark}
              </span>
              <span className="text-xs font-medium leading-tight">{p.name}</span>
            </button>
          ))}
          <button onClick={shareImage} disabled={busy} className="flex flex-col items-center gap-1.5 rounded-xl py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95">
            <span className="grid size-14 place-items-center rounded-2xl bg-secondary ring-1 ring-border" aria-hidden><Ellipsis className="size-6" /></span>
            <span className="text-xs font-medium leading-tight">More apps</span>
          </button>
        </div>
      </section>

      <div className={cn('grid gap-2', canCopyImage ? 'grid-cols-3' : 'grid-cols-2')}>
        <Button variant="secondary" disabled={busy} onClick={saveImage}><Download className="size-4" /> Save</Button>
        {canCopyImage && <Button variant="secondary" disabled={busy} onClick={copyImage}><Copy className="size-4" /> Copy image</Button>}
        <Button variant="secondary" disabled={busy} onClick={copyText}><Copy className="size-4" /> Copy text</Button>
      </div>
      {target.type === 'routine' && (
        link ? (
          <div className="rounded-xl bg-secondary p-3">
            <p className="mb-2 text-sm text-muted-foreground">Anyone who opens this link can add the routine to their own app in one tap.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={busy} onClick={shareLink}><LinkIcon className="size-4" /> Share link</Button>
              <Button variant="ghost" disabled={busy} onClick={() => run(async () => { await navigator.clipboard.writeText(link); toast({ title: 'Link copied' }) })}><Copy className="size-4" /> Copy link</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Routine links work in the website version of the app. Here you can share the image or the text.</p>
        )
      )}
      {template === 'sticker' && <p className="text-sm text-muted-foreground">Stickers have a see-through background. Copy the image, open your Instagram story with a gym photo, and paste it on top.</p>}
    </div>
  )
}

/* ---------- opening a shared routine ---------- */

export function IncomingSheet({ inc }: { inc: Incoming }) {
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <p className="text-sm font-semibold text-primary">Someone shared a routine with you</p>
        <DialogTitle className="text-2xl">{inc.name}</DialogTitle>
        <DialogDescription>{inc.exercises.length} exercises · {inc.exercises.reduce((n, e) => n + e.sets, 0)} sets</DialogDescription>
      </DialogHeader>
      <ol className="overflow-hidden rounded-2xl bg-secondary/60">
        {inc.exercises.map((e, i) => (
          <li key={i} className={cn('flex items-center justify-between gap-3 px-4 py-3', i > 0 && 'border-t border-border')}>
            <span className="min-w-0 truncate font-semibold">{e.name}</span>
            <span className="shrink-0 text-sm text-muted-foreground">{e.sets} sets</span>
          </li>
        ))}
      </ol>
      <Button
        size="lg"
        className="h-14 text-lg"
        onClick={() => {
          addIncoming(inc)
          closeSheet()
          toast({ title: `${inc.name} added`, body: 'Find it under My routines.' })
        }}
      >
        Add to my routines
      </Button>
      <Button variant="ghost" onClick={closeSheet}>No thanks</Button>
    </div>
  )
}

import type { CardData } from './sharecard'

/**
 * One-tap sharing to each social app. A web app can't post into Instagram or TikTok by itself,
 * so each platform uses the most direct route it supports:
 *  - 'compose': open the app's own post composer with the caption filled in; the image is put on
 *    the clipboard so it can be pasted straight into the post.
 *  - 'sheet': open the phone's share menu with the image and caption attached, where the app is one tap away.
 *  - 'story': copy the image and open the Instagram story camera, which offers it as a sticker.
 */
export type Route = 'compose' | 'sheet' | 'story'

export interface Platform {
  id: string
  name: string
  bg: string
  fg?: string
  mark: string
  route: Route
  /** Composer address for 'compose', or the upload page used on computers for 'sheet'. */
  url?: (caption: string, link: string) => string
  web?: string
  phoneOnly?: boolean
}

const e = encodeURIComponent

export const PLATFORMS: Platform[] = [
  { id: 'instagram', name: 'Instagram', bg: 'linear-gradient(45deg,#f9ce34,#ee2a7b 55%,#6228d7)', mark: 'IG', route: 'sheet', web: 'https://www.instagram.com/' },
  { id: 'igstory', name: 'IG Story', bg: 'linear-gradient(45deg,#f9ce34,#ee2a7b 55%,#6228d7)', mark: '+', route: 'story', phoneOnly: true },
  { id: 'tiktok', name: 'TikTok', bg: '#010101', mark: 'TT', route: 'sheet', web: 'https://www.tiktok.com/upload' },
  { id: 'facebook', name: 'Facebook', bg: '#1877f2', mark: 'f', route: 'sheet', web: 'https://www.facebook.com/', url: (_c, link) => `https://www.facebook.com/sharer/sharer.php?u=${e(link)}` },
  { id: 'x', name: 'X', bg: '#000000', mark: '𝕏', route: 'compose', url: (c) => `https://x.com/intent/post?text=${e(c)}` },
  { id: 'threads', name: 'Threads', bg: '#000000', mark: '@', route: 'compose', url: (c) => `https://www.threads.net/intent/post?text=${e(c)}` },
  { id: 'whatsapp', name: 'WhatsApp', bg: '#25d366', mark: 'WA', route: 'compose', url: (c) => `https://wa.me/?text=${e(c)}` },
  { id: 'snapchat', name: 'Snapchat', bg: '#fffc00', fg: '#000000', mark: 'SC', route: 'sheet', web: 'https://www.snapchat.com/' },
  { id: 'messages', name: 'Messages', bg: '#34c759', mark: '…', route: 'compose', url: (c) => `sms:?&body=${e(c)}` },
  { id: 'email', name: 'Email', bg: '#64748b', mark: '@', route: 'compose', url: (c) => `mailto:?subject=${e(c.split('\n')[0])}&body=${e(c)}` },
]

export const isPhone = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))

export function captionFor(d: CardData, link: string) {
  const stats = d.stats
    .filter((s) => s.value && s.value !== '0' && s.value !== '0 min' && s.value !== '–')
    .slice(0, 3)
    .map((s) => {
      const [name, unit] = s.label.split(' · ')
      const label = s.value === '1' ? name.replace(/s$/, '') : name
      return /min|h /.test(s.value) || name === 'Time' ? s.value : `${s.value}${unit ? ` ${unit}` : ''} ${label.toLowerCase()}`
    })
  return [
    `${d.title} ✅`,
    stats.join(' · '),
    d.badge ? `🏆 ${d.badge}` : '',
    link,
    '#gym #fitness #strengthtraining',
  ].filter(Boolean).join('\n')
}

import { useEffect, useState } from 'react'

export type Route = 'home' | 'history' | 'progress' | 'workout'
const ROUTES: Route[] = ['home', 'history', 'progress', 'workout']

function read(): Route {
  const h = location.hash.slice(1) as Route
  return ROUTES.includes(h) ? h : 'home'
}

export function navigate(to: Route) {
  if (location.hash.slice(1) !== to) location.hash = to
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return route
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

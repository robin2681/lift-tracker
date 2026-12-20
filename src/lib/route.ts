import { useEffect, useState } from 'react'

export type Route = 'home' | 'history' | 'mobility' | 'recovery' | 'progress' | 'settings' | 'workout'
const ROUTES: Route[] = ['home', 'history', 'mobility', 'recovery', 'progress', 'settings', 'workout']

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

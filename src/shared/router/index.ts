import { useSyncExternalStore } from 'react'

/** The organizer's screens. The address keeps the screen (#/editor/<id>), so a reload stays on it. */
export type Route =
  | { name: 'home' }
  | { name: 'editor'; id: string }
  | { name: 'setup'; id: string }
  | { name: 'control' }
  | { name: 'history'; id: string }

export function parseRoute(hash: string): Route {
  const [name, id] = hash.replace(/^#\/?/, '').split('/')
  if ((name === 'editor' || name === 'setup' || name === 'history') && id) return { name, id: decodeURIComponent(id) }
  if (name === 'control') return { name }
  return { name: 'home' }
}

export function routeHash(route: Route): string {
  return 'id' in route ? `#/${route.name}/${encodeURIComponent(route.id)}` : route.name === 'home' ? '#/' : `#/${route.name}`
}

type Listener = (from: Route, to: Route) => void
const leaveListeners = new Set<Listener>()

/** Run `fn` each time the screen changes (for example to clean up a screen that was left). */
export function onRouteChange(fn: Listener) {
  leaveListeners.add(fn)
  return () => leaveListeners.delete(fn)
}

let current = parseRoute(location.hash)
const subscribers = new Set<() => void>()

function update() {
  const next = parseRoute(location.hash)
  if (routeHash(next) === routeHash(current)) return
  const from = current
  current = next
  leaveListeners.forEach((fn) => fn(from, next))
  subscribers.forEach((fn) => fn())
}

window.addEventListener('hashchange', update)

/** Go to a screen, at the top of the page. */
export function navigate(route: Route) {
  const hash = routeHash(route)
  if (location.hash === hash || (hash === '#/' && !location.hash)) return
  location.hash = hash
  update()
  window.scrollTo(0, 0)
}

/** The screen being shown; the component updates when it changes. */
export function useRoute(): Route {
  return useSyncExternalStore(
    (fn) => {
      subscribers.add(fn)
      return () => subscribers.delete(fn)
    },
    () => current,
  )
}

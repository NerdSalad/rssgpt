import { useSyncExternalStore } from 'react'

// The bottom tab bar's "Customize" button belongs to whichever page has filters to offer (on a
// phone, the narratives feed). That page registers { open, active } here while it is on screen,
// and the tab bar shows the button only then.
let current = null
const listeners = new Set()

export function setCustomize(next) {
  current = next
  listeners.forEach((l) => l())
}

const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useCustomize = () => useSyncExternalStore(subscribe, () => current)

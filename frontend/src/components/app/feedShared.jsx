import { PARTY } from '../../data/partyRoles'

// General news is no longer offered on /write: party and opposition only.
export const TABS = ['own', 'opposition']
// Level of politics: the party's central channels, or its state units.
export const LEVELS = ['national', 'state']
// Left to right: everything the feed holds, yesterday, today. 'week' is every
// story the backend sends (its window is RSSGPT_NEWS_DAYS), shown as "All".
export const WHEN = ['week', 'yesterday', 'today']
// Eleven to a page in the party (neta) feed; the Sangh feed has its own size (SanghFeed.jsx).
export const PAGE_SIZE = 11

/**
 * Category colours (Addendum 3 A.3). `c` is for bars, borders and glows only;
 * white text goes on `btn` (white on party `c` is 3.5:1). `deep` on `tint`
 * for tags and headings, ink on `lead` for the lead card's button.
 */
export const CAT = {
  own: { c: '#E2611C', btn: '#C2501A', deep: '#A23D0A', tint: '#FBE3D3', lead: '#F59A3A', soft: 'rgba(226,97,28,.30)' },
  opposition: { c: '#2F5D9E', btn: '#2F5D9E', deep: '#1F4277', tint: '#DCE6F5', lead: '#8FB2EA', soft: 'rgba(47,93,158,.30)' },
  general: { c: '#2F8F5B', btn: '#2A8051', deep: '#1E6A41', tint: '#D9EFE2', lead: '#74CF9C', soft: 'rgba(47,143,91,.28)' },
}

// A story's colours: the SP's own red among the opposition's blue.
const SP = { c: '#C62828', btn: '#B3261E', deep: '#8E1B17', tint: '#F9DEDC', lead: '#EF7A72', soft: 'rgba(198,40,40,.28)' }
export const catFor = (story) => (story?.tenant === 'samajwadi' ? SP : CAT[story?.category] || CAT.own)

export const CAT_ICONS = {
  own: <img src={PARTY.symbol} alt="" width="24" height="24" className="size-6 object-contain" />,
  opposition: (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17.5" cy="9" r="2.5" /><path d="M16 14.5a5 5 0 0 1 6 5.5" /></svg>
  ),
  general: (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
  ),
}

/** Arrow keys move the choice within a radio group, and focus follows it. */
export function radioKeys(e, values, current, set) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (step === undefined) return
  e.preventDefault()
  const i = values.indexOf(current)
  const next = values[(i + step + values.length) % values.length]
  set(next)
  const buttons = e.currentTarget.querySelectorAll('[role="radio"]')
  buttons[values.indexOf(next)]?.focus()
}

export const dayKey = (d) => (d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : '')

/**
 * The feed's top story: the hottest of the newest day's (heat 0 to 3, from its topic card), not just
 * the newest. Each hour of age costs it a sixth of a point, so a fresh 2 overtakes a morning 3 and
 * the top changes through the day. A list newest first comes back with that story first; with no
 * heat yet (before the cards are scored) it is left as it is.
 */
export function withTopFirst(list, now = Date.now()) {
  const day = dayKey(list[0]?.date)
  let best = -1
  let score = -Infinity
  list.forEach((s, i) => {
    if (s.heat == null || dayKey(s.date) !== day) return
    const v = s.heat * 6 - (now - (s.date?.getTime() ?? now)) / 3_600_000
    if (v > score) { score = v; best = i }
  })
  return best > 0 ? [list[best], ...list.slice(0, best), ...list.slice(best + 1)] : list
}

// Words for the Scheduler's pages: times, dates, what a schedule sends, the preview's sample stories.
import { roleLabel } from '../../data/partyRoles'
import { regionName } from '../../data/regions'

export const PAID = ['active', 'paused', 'past_due']

/** "सुबह 8:00" / "Morning 8:00" for "08:00". */
export function timeLabel(hhmm, t) {
  const [h, m] = hhmm.split(':').map(Number)
  const part = h < 12 ? 'morning' : h < 16 ? 'noon' : h < 20 ? 'evening' : 'night'
  const h12 = h > 12 ? h - 12 : h
  return { part: t(`scheduler.form.parts.${part}`), clock: `${h12}:${String(m).padStart(2, '0')}` }
}

export function timesText(times, t) {
  return (times || []).map((x) => { const l = timeLabel(x, t); return `${l.part} ${l.clock}` }).join(t('scheduler.form.and'))
}

export function dateText(iso, lang, withTime = false) {
  if (!iso) return ''
  const d = new Date(iso)
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', {
    day: 'numeric', month: 'long', ...(withTime ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}), timeZone: 'Asia/Kolkata',
  }).format(d)
}

/** The next delivery in words, India time: "कल सुबह 8:00" / "Tomorrow Morning 8:00". */
export function nextText(iso, lang, t) {
  if (!iso) return ''
  const d = new Date(iso)
  const day = (x) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(x)
  const hhmm = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(d)
  const l = timeLabel(hhmm, t)
  const which = day(d) === day(new Date()) ? (lang === 'en' ? 'Today' : 'आज') : day(d) === day(new Date(Date.now() + 864e5)) ? (lang === 'en' ? 'Tomorrow' : 'कल') : dateText(iso, lang)
  return `${which} ${lang === 'en' ? l.part.toLowerCase() : l.part} ${l.clock}`
}

function choiceText(c, t, lang) {
  const whose = c.source === 'party' ? t('scheduler.form.party') : c.opposition === 'all' ? t('scheduler.form.oppAll') : t(`scheduler.form.${c.opposition}`)
  const where = c.level === 'state' ? regionName(c.state || '', lang) : t('scheduler.form.national')
  return `${whose} · ${where}${c.issue ? ` · ${t(`issues.${c.issue}.title`)}` : ''}`
}

export function whatText(s, t, lang) {
  if (s.plan === 'sampoorn') {
    const f = s.filters || {}
    const parties = (f.parties || []).map((p) => t(`scheduler.form.${p}`)).join(', ')
    return [`${t('scheduler.pay.filtersAll')}: ${parties}`]
  }
  return (s.choices || []).map((c) => choiceText(c, t, lang))
}

/** The stories the preview shows for a form (sample headlines; the real ones are the day's news). */
export function previewCards(form, t) {
  const H = t('scheduler.form.pvHeadlines')
  if (form.plan === 'sampoorn') {
    const out = [{ tenant: 'bjp', headline: H.party, caption: true }]
    if (form.extras?.slide) out.push({ tenant: 'bjp', headline: H.party, slide: true })
    return out
  }
  return form.choices.map((c) => {
    const tenant = c.source === 'party' ? 'bjp' : c.opposition === 'all' ? 'congress' : c.opposition
    return { tenant, headline: c.source === 'party' ? H.party : c.opposition === 'all' ? H.all : H[c.opposition], caption: form.plan === 'do' }
  })
}

/** The post printed on the cards from the profile (an id like rashtriya_pravakta), in Hindi as the cards are. */
export function profileRole(user) {
  return roleLabel(user?.role, 'hi', user?.morchaPost) || ''
}

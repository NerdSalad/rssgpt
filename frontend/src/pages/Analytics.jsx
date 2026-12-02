import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../api'
import { cx } from '../components/sb'
import { ConsentChoices } from '../analytics/ConsentBanner.jsx'
import { getConsent, onConsent, setConsent } from '../analytics/consent.js'

/**
 * Analytics: the site's own numbers (internal), what was sent to Meta, the Meta
 * settings, who may see analytics, the admin audit log, and every account's own
 * data and privacy choice. The server checks the role on every call; the tabs
 * shown here only follow it.
 */
const TABS = { admin: ['overview', 'meta', 'access', 'audit', 'mine'], viewer: ['overview', 'mine'], user: ['mine'] }
const BAR = '#E2611C'

const card = 'rounded-[18px] border-[1.5px] border-line bg-card p-4 sm:p-5'
const btn = 'inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[15px] font-semibold transition-colors disabled:opacity-60'
const field = 'h-11 w-full min-w-0 rounded-full border-[1.5px] border-ink bg-card px-4 text-[15px] text-ink outline-none focus:border-saffron'

function when(value, lang) {
  if (!value) return '—'
  const d = new Date(String(value).endsWith('Z') || /[+-]\d\d:\d\d$/.test(String(value)) ? value : `${value}Z`)
  return Number.isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(d)
}

function Pills({ label, value, options, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full border-[1.5px] border-line bg-card p-1">
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={cx('min-h-9 rounded-full px-3 text-[14px] font-semibold', value === v ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-2')}>
          {text}
        </button>
      ))}
    </div>
  )
}

function Stat({ label, value, hint }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] bg-paper-2 p-3">
      <span className="text-[13px] font-semibold text-muted">{label}</span>
      <span className="font-mono text-[24px] leading-none font-bold text-ink">{value}</span>
      {hint && <span className="text-[12.5px] text-muted">{hint}</span>}
    </div>
  )
}

/** One series over time: thin bars from the baseline, a tooltip on hover or focus, and a table view. */
function Trend({ series }) {
  const { t } = useTranslation()
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...series.map((s) => s.visitors))
  const W = 640
  const H = 180
  const step = series.length ? W / series.length : W
  const bw = Math.max(2, Math.min(28, step - 2))
  return (
    <section className={card} aria-labelledby="trend-h">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="trend-h" className="m-0 text-[16px] font-bold text-ink">{t('analytics.trend')}</h3>
        <button type="button" onClick={() => setTable((v) => !v)} className="text-[14px] font-semibold text-ink underline underline-offset-4">
          {table ? t('analytics.trendChart') : t('analytics.trendTable')}
        </button>
      </div>
      {!series.length ? <p className="m-0 text-muted">{t('analytics.none')}</p> : table ? (
        <div className="max-h-[260px] overflow-auto">
          <table className="w-full text-left text-[14px]">
            <thead><tr className="text-muted"><th className="py-1">{t('analytics.period')}</th><th>{t('analytics.visitorsCol')}</th><th>{t('analytics.sessionsCol')}</th><th>{t('analytics.viewsCol')}</th><th>{t('analytics.signupsCol')}</th></tr></thead>
            <tbody>{series.map((s) => <tr key={s.period} className="border-t border-line font-mono"><td className="py-1">{s.period}</td><td>{s.visitors}</td><td>{s.sessions}</td><td>{s.views}</td><td>{s.signups}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H + 22}`} className="block h-auto w-full" role="img" aria-label={t('analytics.trend')}>
            {[0.5, 1].map((f) => (
              <g key={f}>
                <line x1="0" x2={W} y1={H - H * f} y2={H - H * f} stroke="currentColor" className="text-line" strokeWidth="1" />
                <text x="0" y={H - H * f - 4} className="fill-[#6b645a] font-mono text-[11px]">{Math.round(max * f)}</text>
              </g>
            ))}
            <line x1="0" x2={W} y1={H} y2={H} stroke="#bdb5a8" strokeWidth="1" />
            {series.map((s, i) => {
              const h = Math.max(s.visitors ? 2 : 0, (s.visitors / max) * (H - 18))
              const x = i * step + (step - bw) / 2
              return (
                <g key={s.period} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
                  <rect x={i * step} y="0" width={step} height={H} fill="transparent" />
                  <path d={`M${x},${H} v${-Math.max(0, h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, h - 4)} z`} fill={BAR} opacity={hover === null || hover === i ? 1 : 0.55} />
                </g>
              )
            })}
            {series.length > 0 && <text x="0" y={H + 16} className="fill-[#6b645a] font-mono text-[11px]">{series[0].period}</text>}
            {series.length > 1 && <text x={W} y={H + 16} textAnchor="end" className="fill-[#6b645a] font-mono text-[11px]">{series.at(-1).period}</text>}
          </svg>
          {hover !== null && series[hover] && (
            <div role="status" className="pointer-events-none absolute top-0 rounded-[10px] border border-line bg-card px-3 py-2 text-[13px] shadow-md"
              style={{ left: `${Math.min(80, (hover / series.length) * 100)}%` }}>
              <div className="font-mono font-bold text-ink">{series[hover].period}</div>
              <div className="text-ink-2">{t('analytics.visitorsCol')}: <b className="font-mono">{series[hover].visitors}</b></div>
              <div className="text-ink-2">{t('analytics.viewsCol')}: <b className="font-mono">{series[hover].views}</b> · {t('analytics.signupsCol')}: <b className="font-mono">{series[hover].signups}</b></div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/** Magnitude by name: one hue, longest first, the value beside each bar. */
function Bars({ title, note, rows, valueKey, labelKey, nameOf = (x) => x }) {
  const { t } = useTranslation()
  const max = Math.max(1, ...rows.map((r) => r[valueKey]))
  return (
    <section className={card}>
      <h3 className="m-0 text-[16px] font-bold text-ink">{title}</h3>
      {note && <p className="mt-1 mb-0 text-[13px] text-muted">{note}</p>}
      {!rows.length ? <p className="mt-3 mb-0 text-muted">{t('analytics.none')}</p> : (
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {rows.map((r) => (
            <li key={r[labelKey]} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-2 text-[14px]">
              <span className="truncate text-ink-2" title={nameOf(r[labelKey])}>{nameOf(r[labelKey])}</span>
              <span className="h-3 rounded-r-[4px] bg-paper-2"><span className="block h-3 rounded-r-[4px]" style={{ width: `${(r[valueKey] / max) * 100}%`, background: BAR }} /></span>
              <span className="font-mono font-semibold text-ink">{r[valueKey]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function duration(t, secs) {
  if (secs == null) return '—'
  const s = Math.round(secs)
  return s < 60 ? t('analytics.seconds', { n: s }) : t('analytics.minutes', { m: Math.floor(s / 60), s: s % 60 })
}

function MetaPanel({ meta }) {
  const { t, i18n } = useTranslation()
  const state = !meta.enabled ? 'off' : meta.configured ? 'connected' : 'notConfigured'
  return (
    <section className={card} aria-labelledby="meta-h">
      <h3 id="meta-h" className="m-0 text-[16px] font-bold text-ink">{t('analytics.metaReported')}</h3>
      <p className="mt-1 mb-3 text-[13px] text-muted">{t('analytics.metaReportedNote')}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('analytics.meta.status')} value={<span className="inline-flex items-center gap-2 text-[17px]"><span aria-hidden="true" className={cx('size-2.5 rounded-full', state === 'connected' ? 'bg-[#138808]' : 'bg-[#b8470c]')} />{t(`analytics.meta.${state}`)}</span>} />
        {meta.sent !== undefined && <Stat label={t('analytics.meta.sent')} value={meta.sent} />}
        {meta.failed !== undefined && <Stat label={t('analytics.meta.failed')} value={meta.failed} />}
        <Stat label={t('analytics.meta.lastSuccess')} value={<span className="text-[15px]">{when(meta.last_success_at, i18n.language)}</span>} hint={meta.last_success_event} />
      </div>
      {(meta.last_error || meta.last_verify_at) && (
        <dl className="mt-3 grid gap-1 text-[14px]">
          {meta.last_verify_at && <div><dt className="inline font-semibold">{t('analytics.meta.lastCheck')}: </dt><dd className="inline">{when(meta.last_verify_at, i18n.language)} · {meta.last_verify_message}</dd></div>}
          {meta.last_error && <div><dt className="inline font-semibold">{t('analytics.meta.lastError')}: </dt><dd className="inline text-critical">{when(meta.last_error_at, i18n.language)} · {meta.last_error}</dd></div>}
        </dl>
      )}
      {meta.recent_errors?.length > 0 && (
        <details className="mt-2 text-[13.5px]">
          <summary className="cursor-pointer font-semibold">{t('analytics.meta.errors')} ({meta.recent_errors.length})</summary>
          <ul className="m-0 mt-2 list-none p-0">{meta.recent_errors.map((e, i) => <li key={i} className="border-t border-line py-1">{when(e.at, i18n.language)} · {e.event} · HTTP {e.http} · {e.error}</li>)}</ul>
        </details>
      )}
    </section>
  )
}

function Overview() {
  const { t, i18n } = useTranslation()
  const [days, setDays] = useState(30)
  const [group, setGroup] = useState('day')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setError('')
    api.analyticsSummary(days, group).then((d) => { if (live) setData(d) }).catch(() => { if (live) setError(t('analytics.failed')) })
    return () => { live = false }
  }, [days, group, t])
  const s = data?.internal
  const ev = (n) => t(`analytics.eventNames.${n}`, { defaultValue: n })
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Pills label={t('analytics.range')} value={days} onChange={setDays} options={[7, 30, 90, 365].map((d) => [d, t(`analytics.ranges.${d}`)])} />
        <Pills label={t('analytics.group')} value={group} onChange={setGroup} options={['day', 'week', 'month'].map((g) => [g, t(`analytics.groups.${g}`)])} />
      </div>
      {error && <p role="alert" className="m-0 text-critical">{error}</p>}
      {!s ? !error && <p className="m-0 text-muted">{t('analytics.loading')}</p> : (
        <>
          <section className={card} aria-labelledby="int-h">
            <h3 id="int-h" className="m-0 text-[16px] font-bold text-ink">{t('analytics.internal')}</h3>
            <p className="mt-1 mb-3 text-[13px] text-muted">{t('analytics.internalNote')}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              <Stat label={t('analytics.stats.visitors')} value={s.visitors} />
              <Stat label={t('analytics.stats.views')} value={s.page_views} />
              <Stat label={t('analytics.stats.sessions')} value={s.sessions} />
              <Stat label={t('analytics.stats.avgSession')} value={<span className="text-[20px]">{duration(t, s.avg_session_seconds)}</span>} />
              <Stat label={t('analytics.stats.activeDay')} value={s.active_users.day} />
              <Stat label={t('analytics.stats.activeWeek')} value={s.active_users.week} />
              <Stat label={t('analytics.stats.activeMonth')} value={s.active_users.month} />
              <Stat label={t('analytics.stats.signedIn')} value={s.signed_in_users} />
              <Stat label={t('analytics.stats.signups')} value={s.signups} hint={`${t('analytics.stats.signupRate')}: ${s.signup_rate}%`} />
              <Stat label={t('analytics.stats.leads')} value={s.leads} hint={`${t('analytics.stats.leadRate')}: ${s.lead_rate}%`} />
              <Stat label={t('analytics.lastEvent')} value={<span className="text-[15px]">{when(s.last_event?.at, i18n.language)}</span>} hint={s.last_event ? ev(s.last_event.name) : ''} />
            </div>
          </section>
          <Trend series={s.series} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Bars title={t('analytics.sources')} note={t('analytics.sourcesNote')} rows={s.sources} valueKey="sessions" labelKey="source" />
            <Bars title={t('analytics.events')} rows={s.events} valueKey="count" labelKey="name" nameOf={ev} />
            <Bars title={t('analytics.pages')} rows={s.pages} valueKey="views" labelKey="path" />
            <Bars title={t('analytics.devices')} rows={Object.entries(s.devices).map(([device, n]) => ({ device, n }))} valueKey="n" labelKey="device" />
          </div>
          <MetaPanel meta={data.meta} />
        </>
      )}
    </div>
  )
}

function MetaSettings() {
  const { t } = useTranslation()
  const [cfg, setCfg] = useState(null)
  const [form, setForm] = useState({})
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')
  const [status, setStatus] = useState(null)
  const load = useCallback(() => {
    api.analyticsConfig().then((c) => { setCfg(c); setForm({ enabled: c.enabled, pixel_id: c.pixel_id, dataset_id: c.dataset_id, test_event_code: c.test_event_code, access_token: '' }) }).catch(() => setNote(t('analytics.failed')))
    api.analyticsSummary(30, 'day').then((d) => setStatus(d.meta)).catch(() => {})
  }, [t])
  useEffect(load, [load])
  const run = async (key, fn) => {
    setBusy(key); setNote('')
    try { const r = await fn(); setNote(r?.message || t('analytics.meta.saved')); load() } catch (e) { setNote(e.message || t('analytics.failed')) } finally { setBusy('') }
  }
  if (!cfg) return <p className="m-0 text-muted">{note || t('analytics.loading')}</p>
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  return (
    <div className="flex flex-col gap-4">
      <form className={cx(card, 'flex flex-col gap-3')} onSubmit={(e) => { e.preventDefault(); run('save', () => api.analyticsSaveConfig({ ...form, access_token: form.access_token || null })) }}>
        <h3 className="m-0 text-[16px] font-bold text-ink">{t('analytics.meta.settings')}</h3>
        <label className="flex items-center gap-3 text-[15px] font-semibold text-ink">
          <input type="checkbox" className="size-5 accent-[#E2611C]" checked={Boolean(form.enabled)} onChange={set('enabled')} />
          {t('analytics.meta.enabled')}
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1"><span className="text-[13px] text-muted">{t('analytics.meta.pixelId')}</span><input className={field} inputMode="numeric" value={form.pixel_id || ''} onChange={set('pixel_id')} /></label>
          <label className="flex flex-col gap-1"><span className="text-[13px] text-muted">{t('analytics.meta.datasetId')}</span><input className={field} inputMode="numeric" value={form.dataset_id || ''} onChange={set('dataset_id')} /><span className="text-[12.5px] text-muted">{t('analytics.meta.datasetHelp')}</span></label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">{t('analytics.meta.token')}</span>
          <input className={field} type="password" autoComplete="off" value={form.access_token || ''} onChange={set('access_token')} disabled={!cfg.can_store_token} placeholder="••••••••" />
          <span className="text-[12.5px] text-muted">{!cfg.can_store_token ? t('analytics.meta.tokenCannotStore') : cfg.token_set ? t('analytics.meta.tokenSet', { source: t(`analytics.meta.sources.${cfg.token_source}`) }) : t('analytics.meta.tokenNone')}</span>
        </label>
        {cfg.token_source === 'settings' && (
          <button type="button" className="self-start text-[14px] font-semibold text-critical underline underline-offset-4" onClick={() => run('clear', () => api.analyticsSaveConfig({ clear_token: true }))}>{t('analytics.meta.clearToken')}</button>
        )}
        <label className="flex flex-col gap-1"><span className="text-[13px] text-muted">{t('analytics.meta.testCode')}</span><input className={field} value={form.test_event_code || ''} onChange={set('test_event_code')} /><span className="text-[12.5px] text-muted">{t('analytics.meta.testHelp')}</span></label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={Boolean(busy)} className={cx(btn, 'bg-ink text-paper hover:bg-saffron-deep')}>{t('analytics.meta.save')}</button>
          <button type="button" disabled={Boolean(busy)} onClick={() => run('verify', api.analyticsVerifyMeta)} className={cx(btn, 'border-[1.5px] border-ink text-ink hover:bg-paper-2')}>{t('analytics.meta.verify')}</button>
          <button type="button" disabled={Boolean(busy)} onClick={() => run('test', api.analyticsTestMeta)} className={cx(btn, 'border-[1.5px] border-ink text-ink hover:bg-paper-2')}>{t('analytics.meta.test')}</button>
        </div>
        {note && <p role="status" className="m-0 text-[14px] font-semibold text-ink">{note}</p>}
      </form>
      {status && <MetaPanel meta={status} />}
    </div>
  )
}

function Access() {
  const { t } = useTranslation()
  const [rows, setRows] = useState(null)
  const [ident, setIdent] = useState('')
  const [role, setRole] = useState('viewer')
  const [note, setNote] = useState('')
  const load = useCallback(() => { api.analyticsAccess().then(setRows).catch(() => setNote(t('analytics.failed'))) }, [t])
  useEffect(load, [load])
  const grant = async (e) => {
    e.preventDefault(); setNote('')
    try { await api.analyticsGrant(ident.trim(), role); setIdent(''); setNote(t('analytics.access.granted')); load() } catch (err) { setNote(err.message) }
  }
  return (
    <section className={cx(card, 'flex flex-col gap-3')}>
      <h3 className="m-0 text-[16px] font-bold text-ink">{t('analytics.access.title')}</h3>
      <p className="m-0 text-[13.5px] text-muted">{t('analytics.access.note')}</p>
      <form onSubmit={grant} className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className={field} value={ident} onChange={(e) => setIdent(e.target.value)} placeholder={t('analytics.access.identifier')} aria-label={t('analytics.access.identifier')} required minLength={3} />
        <select className={field} value={role} onChange={(e) => setRole(e.target.value)} aria-label={t('analytics.access.role')}>
          {['viewer', 'admin'].map((r) => <option key={r} value={r}>{t(`analytics.access.roles.${r}`)}</option>)}
        </select>
        <button type="submit" className={cx(btn, 'bg-ink text-paper hover:bg-saffron-deep')}>{t('analytics.access.grant')}</button>
      </form>
      {note && <p role="status" className="m-0 text-[14px] font-semibold text-ink">{note}</p>}
      <ul className="m-0 flex list-none flex-col p-0">
        {(rows || []).map((r) => (
          <li key={r.user_id || r.name} className="flex items-center gap-3 border-t border-line py-2 text-[14.5px]">
            <span className="min-w-0 flex-1 truncate font-semibold text-ink">{r.name || r.user_id}</span>
            <span className="text-muted">{t(`analytics.access.roles.${r.role}`)}{r.from_env ? ` · ${t('analytics.access.fromEnv')}` : ''}</span>
            {!r.from_env && <button type="button" onClick={() => api.analyticsRevoke(r.user_id).then(load).catch((e) => setNote(e.message))} className="text-[14px] font-semibold text-critical underline underline-offset-4">{t('analytics.access.revoke')}</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Audit() {
  const { t, i18n } = useTranslation()
  const [rows, setRows] = useState(null)
  useEffect(() => { api.analyticsAudit().then(setRows).catch(() => setRows([])) }, [])
  return (
    <section className={card}>
      <h3 className="m-0 mb-3 text-[16px] font-bold text-ink">{t('analytics.audit.title')}</h3>
      {!rows ? <p className="m-0 text-muted">{t('analytics.loading')}</p> : !rows.length ? <p className="m-0 text-muted">{t('analytics.none')}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[14px]">
            <thead><tr className="text-muted"><th className="py-1">{t('analytics.audit.at')}</th><th>{t('analytics.audit.who')}</th><th>{t('analytics.audit.action')}</th><th>{t('analytics.audit.target')}</th></tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i} className="border-t border-line align-top">
                <td className="py-1 whitespace-nowrap">{when(r.at, i18n.language)}</td>
                <td>{r.actor}</td>
                <td>{t(`analytics.actions.${r.action}`, { defaultValue: r.action })}{r.detail?.fields ? ` (${r.detail.fields.join(', ')})` : ''}{r.detail?.role ? ` · ${r.detail.role}` : ''}</td>
                <td>{r.target}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Mine({ me, onChange }) {
  const { t, i18n } = useTranslation()
  const [consent, setLocal] = useState(getConsent)
  const [note, setNote] = useState('')
  useEffect(() => onConsent(setLocal), [])
  return (
    <div className="flex flex-col gap-4">
      <section className={cx(card, 'flex flex-col gap-3')}>
        <h3 className="m-0 text-[16px] font-bold text-ink">{t('analytics.mine.choice')}</h3>
        <ConsentChoices value={consent} onChange={(v) => { setConsent(v); setNote(t('analytics.consent.saved')) }} />
        <label className="flex items-start gap-3 rounded-[14px] bg-paper-2 p-3">
          <input type="checkbox" className="mt-1 size-5 accent-[#E2611C]" checked={Boolean(me.opt_out)}
            onChange={(e) => api.analyticsPrivacy(e.target.checked).then(() => { onChange(); setNote(t('analytics.consent.saved')) }).catch((err) => setNote(err.message))} />
          <span className="flex flex-col gap-0.5"><span className="text-[15px] font-bold text-ink">{t('analytics.mine.optOut')}</span><span className="text-[13.5px] text-muted">{t('analytics.mine.optOutNote')}</span></span>
        </label>
        {note && <p role="status" className="m-0 text-[14px] font-semibold text-ink">{note}</p>}
      </section>
      <section className={card}>
        <h3 className="m-0 mb-2 text-[16px] font-bold text-ink">{t('analytics.mine.recent')}</h3>
        {!me.events.length ? <p className="m-0 text-muted">{t('analytics.none')}</p> : (
          <ul className="m-0 list-none p-0">{me.events.map((e, i) => (
            <li key={i} className="flex flex-wrap gap-x-3 border-t border-line py-1.5 text-[14px]">
              <span className="font-mono text-muted">{when(e.at, i18n.language)}</span>
              <span className="font-semibold text-ink">{t(`analytics.eventNames.${e.name}`, { defaultValue: e.name })}</span>
              <span className="text-muted">{e.path}</span>
            </li>
          ))}</ul>
        )}
      </section>
    </div>
  )
}

export default function Analytics() {
  const { t } = useTranslation()
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('')
  const load = useCallback(() => { api.analyticsMe().then(setMe).catch(() => setError(t('analytics.failed'))) }, [t])
  useEffect(load, [load])
  const tabs = useMemo(() => TABS[me?.role] || TABS.user, [me])
  const current = tabs.includes(tab) ? tab : tabs[0]
  return (
    <section aria-labelledby="an-h" className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-4 pt-4 pb-28 sm:px-8">
      <h1 id="an-h" className="hd m-0 text-[30px] leading-none">{t('analytics.title')}</h1>
      {error && <p role="alert" className="m-0 text-critical">{error}</p>}
      {!me ? !error && <p className="m-0 text-muted">{t('analytics.loading')}</p> : (
        <>
          {tabs.length > 1 && <Pills label={t('analytics.title')} value={current} onChange={setTab} options={tabs.map((k) => [k, t(`analytics.tabs.${k}`)])} />}
          {current === 'overview' && <Overview />}
          {current === 'meta' && <MetaSettings />}
          {current === 'access' && <Access />}
          {current === 'audit' && <Audit />}
          {current === 'mine' && <Mine me={me} onChange={load} />}
        </>
      )}
    </section>
  )
}

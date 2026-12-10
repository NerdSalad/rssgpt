// "My scheduler": whether it runs and when it sends next, pause / resume / a sample, what it sends,
// a way up to Sampoorn, what was sent lately, and cancelling.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cancelSchedule, getDeliveries, pauseSchedule, resumeSchedule, sendSample } from '../../api/scheduler'
import { cx } from '../sb'
import { dateText, nextText, timesText, whatText } from './format'

const BADGE = {
  delivered: 'bg-[#DDEFD9] text-[#1F5A23]', read: 'bg-[#DDEFD9] text-[#1F5A23]', sent: 'bg-paper-2 text-ink-2', queued: 'bg-paper-2 text-ink-2',
  failed: 'bg-[#F9D8D4] text-[#8A1C12]', skipped: 'bg-paper-2 text-muted',
}

export default function Manage({ schedule, onChange }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const s = schedule
  const [pausing, setPausing] = useState(false)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState('')
  const [sample, setSample] = useState(false)
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let alive = true
    getDeliveries().then((d) => alive && setRows(d)).catch(() => alive && setRows([]))
    return () => { alive = false }
  }, [])

  const act = async (name, fn) => {
    setBusy(name)
    try {
      onChange(await fn())
    } finally {
      setBusy('')
    }
  }
  const paused = s.status === 'paused'
  const name = t(`scheduler.names.${s.plan}`)
  const channels = s.channels.map((c) => (c === 'whatsapp' ? `WhatsApp · ${s.whatsapp}` : `${t('scheduler.form.mail')} · ${s.email}`))
  const statusCls = paused ? 'bg-[#3B2A1E] text-[#F4C27A]' : s.status === 'past_due' ? 'bg-[#3A1D18] text-[#F4A08F]' : 'bg-[#1E2E1C] text-[#B7E3AE]'

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-6 pb-14 sm:px-10 sm:pt-8">
      <h1 className="hd m-0 text-[clamp(44px,6vw,60px)]">{t('scheduler.manage.title')}</h1>

      {s.status === 'past_due' && (
        <div role="alert" className="sched-rise rounded-[18px] border-[1.5px] border-critical bg-card p-4">
          <b className="font-display text-[20px]">{t('scheduler.manage.graceTitle')}</b>
          <p className="m-0 text-[15px] text-ink-2">{t('scheduler.manage.grace', { date: dateText(s.grace_until, lang) })}</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,500px)_1fr]">
        <div className="flex flex-col gap-4 rounded-[28px] bg-ink p-6 text-paper sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={cx('inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[15px] font-semibold', statusCls)}>
              <span className={cx('size-2 rounded-full', paused ? 'bg-[#F0A63A]' : 'sched-pulse bg-success')} />
              {t(`scheduler.manage.status.${s.status}`)}
            </span>
            <span className="text-[14px] text-dark-muted">{t('scheduler.manage.planLine', { name, price: s.price.label, per: t(`scheduler.plans.per.${s.period || 'month'}`) })}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[16px] text-dark-muted">{paused ? (s.paused_until ? t('scheduler.manage.pausedUntil', { date: dateText(s.paused_until, lang) }) : t('scheduler.manage.pausedOpen')) : t('scheduler.manage.next')}</span>
            <b className="font-display text-[clamp(40px,5vw,56px)] leading-none">{s.next_delivery_at ? nextText(s.next_delivery_at, lang, t) : t('scheduler.manage.nextNone')}</b>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {paused ? (
              <button type="button" disabled={!!busy} onClick={() => act('resume', resumeSchedule)} className="min-h-[52px] flex-1 rounded-full bg-saffron px-5 font-display text-[19px] font-bold text-ink">{t('scheduler.manage.resume')}</button>
            ) : (
              <button type="button" aria-expanded={pausing} onClick={() => setPausing((v) => !v)} className="min-h-[52px] flex-1 rounded-full border-[1.5px] border-paper px-5 font-display text-[19px] font-semibold">
                {pausing ? t('scheduler.manage.keep') : t('scheduler.manage.pause')}
              </button>
            )}
            <button
              type="button"
              disabled={!!busy || sample}
              onClick={async () => { await act('test', sendSample).catch(() => {}); setSample(true) }}
              className="min-h-[52px] flex-1 rounded-full bg-saffron px-5 font-display text-[19px] font-bold text-ink disabled:opacity-70"
            >
              {sample ? t('scheduler.manage.sampleSent') : t('scheduler.manage.sendNow')}
            </button>
          </div>
          {pausing && !paused && (
            <div className="sched-rise flex flex-col gap-2.5 border-t border-dark-line pt-4">
              <span className="text-[15px] text-dark-muted">{t('scheduler.manage.pauseFor')}</span>
              <div className="flex flex-wrap gap-2">
                {[1, 3, 7, null].map((d) => (
                  <button
                    key={String(d)}
                    type="button"
                    disabled={!!busy}
                    onClick={async () => { await act('pause', () => pauseSchedule(d)); setPausing(false) }}
                    className="min-h-11 rounded-full border border-[#5C5346] bg-[#221C16] px-4 text-[15px] font-semibold"
                  >
                    {d ? t('scheduler.manage.days', { n: d }) : t('scheduler.manage.untilResume')}
                  </button>
                ))}
              </div>
              <span className="text-[13px] text-dark-muted">{t('scheduler.manage.pauseNote')}</span>
            </div>
          )}
          <div className="mt-auto flex justify-between gap-3 border-t border-dark-line pt-3.5 text-[14px] text-dark-muted">
            <span>{s.cancel_at_period_end ? t('scheduler.manage.ends', { date: dateText(s.current_period_end, lang) }) : t('scheduler.manage.renews', { date: dateText(s.current_period_end, lang) })}</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['where', channels],
            ['when', [t('scheduler.form.daily', { when: timesText(s.times, t) }), 'IST']],
            ['what', whatText(s, t, lang)],
          ].map(([k, lines]) => (
            <div key={k} className="flex flex-col gap-2 rounded-[22px] border-[1.5px] border-line bg-card p-5">
              <div className="flex justify-between gap-2">
                <span className="sched-eyebrow text-[12px] font-semibold text-muted">{t(`scheduler.manage.${k}`)}</span>
                <Link to="/schedule/setup" className="text-[15px] text-saffron-deep">{t('scheduler.manage.change')}</Link>
              </div>
              {lines.map((l, i) => <span key={i} className={cx(i === 0 ? 'font-display text-[22px] leading-tight font-bold' : 'text-[15px] text-ink-2')}>{l}</span>)}
            </div>
          ))}
          {s.plan !== 'sampoorn' ? (
            <div className="flex flex-col gap-2 rounded-[22px] border-[1.5px] border-[#F4A574] bg-saffron-tint p-5">
              <div className="flex justify-between gap-2">
                <span className="sched-eyebrow text-[12px] font-semibold text-saffron-deep">{t('scheduler.form.plan')}</span>
                <Link to="/schedule/setup?plan=sampoorn" className="text-[15px] text-saffron-deep">{t('scheduler.manage.seePlans')}</Link>
              </div>
              <b className="font-display text-[22px] leading-tight">{t('scheduler.manage.upTitle')}</b>
              <span className="text-[15px] leading-snug text-[#5C3112]">{t('scheduler.manage.up')}</span>
            </div>
          ) : <div aria-hidden="true" />}
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="hd m-0 text-[30px]">{t('scheduler.manage.history')}</h2>
        {rows && rows.length === 0 ? (
          <p className="m-0 rounded-[18px] border-[1.5px] border-dashed border-line p-5 text-muted">{t('scheduler.manage.historyEmpty')}</p>
        ) : (
          <div className="overflow-x-auto rounded-[20px] border-[1.5px] border-line bg-card">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="bg-paper">
                  {t('scheduler.manage.cols').map((c) => <th key={c} scope="col" className="px-4 py-3 sched-eyebrow text-[12px] font-semibold text-muted">{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {(rows || []).map((d) => (
                  <tr key={d.id} className="border-t border-line align-middle">
                    <th scope="row" className="px-4 py-3 text-[15px] font-semibold">{dateText(d.slot_date + 'T00:00:00+05:30', lang)} · {d.slot_time}{d.test && <span className="ml-2 rounded-full bg-paper-2 px-2 py-0.5 text-[12px]">{t('scheduler.manage.sampleTag')}</span>}</th>
                    <td className="px-4 py-3 text-[15px]">{d.headlines.map((h, i) => <span key={i} className={cx('block', i > 0 && 'text-muted')}>{h}</span>)}</td>
                    <td className="px-4 py-3 text-[15px]">{d.channel === 'whatsapp' ? 'WhatsApp' : t('scheduler.form.mail')}</td>
                    <td className="px-4 py-3"><span className={cx('rounded-full px-3 py-1 text-[14px] font-semibold', BADGE[d.status])}>{t(`scheduler.manage.d.${d.status}`)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[14px] text-muted">
        <span>{t('scheduler.manage.note')}</span>
        {!s.cancel_at_period_end && (asking ? (
          <span className="flex flex-wrap items-center gap-3 text-ink">
            {t('scheduler.manage.cancelAsk', { date: dateText(s.current_period_end, lang) })}
            <button type="button" disabled={!!busy} onClick={async () => { await act('cancel', cancelSchedule); setAsking(false) }} className="min-h-11 rounded-full bg-critical px-4 font-semibold text-white">{t('scheduler.manage.cancelYes')}</button>
            <button type="button" onClick={() => setAsking(false)} className="min-h-11 px-2 font-semibold underline">{t('scheduler.manage.cancelNo')}</button>
          </span>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className="min-h-11 text-critical underline underline-offset-4">{t('scheduler.manage.cancel')}</button>
        ))}
      </div>
    </main>
  )
}

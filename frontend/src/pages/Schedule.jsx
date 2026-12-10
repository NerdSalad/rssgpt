// The Scheduler: /schedule (the plans, or "My scheduler" once paid), /schedule/setup (the form),
// /schedule/pay and /schedule/done. See backend/services/scheduler_service.py for the states.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { useGuestSignUp } from '../components/app/GuestLock.jsx'
import {
  PERIODS, PLAN_IDS, PRICES, blankForm, priceOf, changePlan, confirmPayment, deleteSchedulePhoto, getSchedule, getSchedulePhoto,
  guessRegion, loadRazorpay, reshapeForm, saveSchedule, saveSchedulePhoto, sendSample, startCheckout,
} from '../api/scheduler'
import { savedPhoto, savePhoto } from '../utils/photoStore'
import { cx, Icons } from '../components/sb'
import PlanCards, { PeriodPicker, RegionPicker } from '../components/scheduler/PlanCards.jsx'
import ScheduleForm from '../components/scheduler/ScheduleForm.jsx'
import Preview from '../components/scheduler/Preview.jsx'
import Manage from '../components/scheduler/Manage.jsx'
import { Clock, StepRail } from '../components/scheduler/shared.jsx'
import { PAID, nextText, profileRole, timesText, whatText } from '../components/scheduler/format.js'
import '../components/scheduler/scheduler.css'

const PHONE = /^(?:[6-9]\d{9}|\+[1-9]\d{7,14})$/

/** The schedule, loaded once per page: undefined while loading, null when there is none. */
function useSchedule() {
  const [schedule, setSchedule] = useState(undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    getSchedule().then((s) => alive && setSchedule(s || null)).catch(() => alive && (setSchedule(null), setError('load')))
    return () => { alive = false }
  }, [])
  return [schedule, setSchedule, error]
}

function Loading() {
  const { t } = useTranslation()
  return (
    <div role="status" className="flex flex-1 items-center justify-center px-4 py-20">
      <span aria-hidden="true" className="sched-spin size-8 rounded-full border-[3px] border-line border-t-saffron" />
      <span className="sr-only-sb">{t('scheduler.done.checking')}</span>
    </div>
  )
}

/** A writer's cut-out photo is large; the server keeps a smaller copy (at most 720 px tall, WebP). */
async function shrink(dataUrl) {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const scale = Math.min(1, 720 / img.height)
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/webp', 0.9)
}

// ── /schedule ──────────────────────────────────────────────────────────────
function Plans({ draft }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  // A guest sees the plans; choosing one ends the guest session and opens sign-up (signed in as a
  // guest, /signup would send it back to /write).
  const guestSignUp = useGuestSignUp()
  const [region, setRegion] = useState(draft?.region || guessRegion())
  const [period, setPeriod] = useState(draft?.period || 'month')
  const every = t(`scheduler.plans.every.${period}`)
  const pick = (plan) => {
    if (user?.isGuest) return guestSignUp()
    navigate(`/schedule/setup?plan=${plan}&region=${region}&period=${period}`)
  }
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pt-5 pb-14 sm:px-10 sm:pt-7">
      {/* Short on top, so the plans are on the first screen; the region comes after them. */}
      <div className="flex max-w-[1100px] flex-col gap-2">
        <span className="sched-eyebrow text-[13px] font-semibold text-saffron-deep">{t('scheduler.plans.eyebrow')}</span>
        <h1 className="hd m-0 text-[clamp(34px,4.6vw,52px)] leading-[1.02]">
          {t('scheduler.plans.title1')} <span className="text-saffron">{t('scheduler.plans.titleAccent')}</span> {t('scheduler.plans.title2')}
        </h1>
        <p className="m-0 text-[16px] leading-snug text-ink-2">{t('scheduler.plans.sub')}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker period={period} onChange={setPeriod} />
        {user?.isGuest && (
          <p className="m-0 flex flex-wrap items-center gap-2 text-[15px] text-ink-2">
            {t('scheduler.plans.guest')} <button type="button" onClick={guestSignUp} className="font-semibold text-saffron-deep">{t('scheduler.plans.signUp')} →</button>
          </p>
        )}
      </div>
      <PlanCards region={region} period={period} selected={draft?.plan} onPick={pick} />
      <div className="flex flex-col items-center justify-between gap-4 border-t border-line pt-5 sm:flex-row sm:items-end">
        <p className="m-0 text-center text-[15px] text-muted sm:text-left">{t('scheduler.plans.foot', { every })}</p>
        {/* The region comes from the time zone; picking another is for checking prices locally. */}
        {import.meta.env.DEV
          ? <RegionPicker region={region} onChange={setRegion} />
          : <span className="text-[14px] text-muted">{t(`scheduler.regions.${region}`)} · {PRICES[region].ek.month.currency}</span>}
      </div>
    </main>
  )
}

export function ScheduleHome() {
  const [schedule, setSchedule] = useSchedule()
  if (schedule === undefined) return <Loading />
  if (schedule && (PAID.includes(schedule.status) || schedule.cancel_at_period_end && schedule.status !== 'expired')) {
    return <Manage schedule={schedule} onChange={setSchedule} />
  }
  return <Plans draft={schedule} />
}

// ── /schedule/setup ────────────────────────────────────────────────────────
function validate(form) {
  const e = {}
  if (form.channels.includes('whatsapp')) {
    if (!PHONE.test((form.whatsapp || '').replace(/\s/g, ''))) e.wa = true
    if (!form.wa_opt_in) e.optIn = true
  }
  if (form.channels.includes('email') && !/^\S+@\S+\.\S+$/.test(form.email || '')) e.mail = true
  form.choices.forEach((c, i) => { if (c.level === 'state' && !c.state) e[`choice${i}`] = 'state' })
  if (!form.times.length) e.times = true
  return e
}

export function ScheduleSetup() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [schedule] = useSchedule()
  const [edited, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const [photoValue, setPhotoValue] = useState('')
  const photoOrig = useRef(null) // the photo as picked and its turns, so a turn cuts out again from the whole photo
  const [photoBusy, setPhotoBusy] = useState(false)
  const device = useMemo(() => savedPhoto(user?.id), [user?.id])

  // The form to start from: the saved schedule (moved to the plan asked for), or a new one.
  const initial = useMemo(() => {
    if (schedule === undefined) return null
    const wanted = PLAN_IDS.includes(params.get('plan')) ? params.get('plan') : null
    const region = schedule?.region || (import.meta.env.DEV && params.get('region')) || guessRegion()
    const askedPeriod = PERIODS.includes(params.get('period')) ? params.get('period') : null
    if (schedule) {
      const { status: _s, price: _p, ...saved } = schedule
      const base = wanted && wanted !== saved.plan ? reshapeForm(saved, wanted, user) : saved
      // A draft takes the period picked on the plans page; a paid schedule keeps its own.
      return askedPeriod && !PAID.includes(schedule.status) ? { ...base, period: askedPeriod } : { period: 'month', ...base }
    }
    return blankForm(wanted || 'do', user, PRICES[region] ? region : 'in', askedPeriod || 'month')
  }, [schedule, params, user])
  const form = edited || initial

  useEffect(() => {
    if (!schedule?.has_photo) return
    let alive = true
    getSchedulePhoto().then((p) => alive && p && setPhotoValue(p)).catch(() => {})
    return () => { alive = false }
  }, [schedule?.has_photo])

  const paid = schedule && PAID.includes(schedule.status)
  const photo = {
    value: photoValue,
    device: device && !photoValue ? device : '',
    busy: photoBusy,
    useDevice: async () => {
      setPhotoBusy(true)
      try {
        const small = await shrink(device)
        await saveSchedulePhoto(small)
        setPhotoValue(small)
      } finally {
        setPhotoBusy(false)
      }
    },
    add: async (file, turns = 0) => {
      setPhotoBusy(true)
      try {
        const { cutOutPerson } = await import('../utils/cutout')
        const cut = await cutOutPerson(file, turns)
        photoOrig.current = { file, turns }
        savePhoto(user?.id, cut)
        const small = await shrink(cut)
        await saveSchedulePhoto(small)
        setPhotoValue(small)
      } finally {
        setPhotoBusy(false)
      }
    },
    // A quarter turn (1 right, -1 left): cut out again from the photo as picked, or the kept one turned.
    turn: async (dir) => {
      const o = photoOrig.current
      if (o) return photo.add(o.file, o.turns + dir)
      setPhotoBusy(true)
      try {
        const { turnImage } = await import('../utils/cutout')
        const small = await turnImage(photoValue, dir)
        await saveSchedulePhoto(small)
        setPhotoValue(small)
      } finally {
        setPhotoBusy(false)
      }
    },
    remove: async () => {
      photoOrig.current = null
      await deleteSchedulePhoto().catch(() => {})
      setPhotoValue('')
    },
  }

  const switchPlan = useCallback((plan) => setForm((f) => { const cur = f || initial; return cur.plan === plan ? cur : reshapeForm(cur, plan, user) }), [user, initial])

  if (!form) return <Loading />
  const price = priceOf(form.region, form.plan, form.period)
  const every = t(`scheduler.plans.every.${form.period || 'month'}`)
  const planChanged = paid && form.plan !== schedule.plan

  const submit = async () => {
    const e = validate(form)
    setErrors(e)
    setFailed('')
    if (Object.keys(e).length) {
      document.querySelector('[aria-invalid="true"], .text-critical')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setBusy(true)
    try {
      const body = { ...form, whatsapp: form.channels.includes('whatsapp') ? form.whatsapp.replace(/\s/g, '') : null, email: form.channels.includes('email') ? form.email : null }
      if (planChanged) {
        await changePlan(body)
        navigate('/schedule')
      } else {
        await saveSchedule(body)
        navigate(paid ? '/schedule' : '/schedule/pay')
      }
    } catch (err) {
      setFailed(err?.message || t('scheduler.form.errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-6 pb-32 sm:px-10 sm:pt-8 lg:pb-14">
      {!paid && <StepRail step={1} />}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-1.5">
          <h1 className="hd m-0 text-[clamp(40px,5.5vw,52px)]">{paid ? t('scheduler.manage.editTitle') : t('scheduler.form.title')}</h1>
          <p className="m-0 text-[17px] text-ink-2">{t('scheduler.form.sub')}</p>
        </div>
        <div role="radiogroup" aria-label={t('scheduler.form.plan')} className="flex self-start rounded-full bg-ink p-1 lg:self-auto">
          {PLAN_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={form.plan === id}
              onClick={() => switchPlan(id)}
              className={cx('min-h-11 rounded-full px-4 font-display text-[18px] font-semibold transition-colors sm:px-5', form.plan === id ? 'bg-saffron text-ink' : 'text-paper')}
            >
              {t(`scheduler.names.${id}`)} <span className="font-body text-[13px] font-medium opacity-80">{priceOf(form.region, id, form.period).label}</span>
            </button>
          ))}
        </div>
      </div>

      {!paid && <PeriodPicker period={form.period || 'month'} onChange={(period) => setForm({ ...form, period })} />}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <ScheduleForm form={form} onChange={setForm} user={user} photo={photo} errors={errors} />
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <span className="sched-eyebrow text-[12px] font-semibold text-muted">{t('scheduler.form.preview')}</span>
            <span className="rounded-full bg-paper-2 px-2.5 py-0.5 text-[13px] font-semibold text-ink-2">{t('scheduler.form.sample')}</span>
          </div>
          <Preview form={form} author={form.card.name || user?.name || ''} role={form.card.role || profileRole(user)} photo={photoValue} />
          <div className="fixed inset-x-0 bottom-[68px] z-20 flex flex-col gap-2 border-t-[1.5px] border-ink bg-card p-4 md:bottom-0 lg:static lg:rounded-[22px] lg:border-[1.5px] lg:border-line lg:p-5">
            <div className="hidden justify-between text-[16px] lg:flex">
              <span>{t('scheduler.form.plan')} · <b>{t(`scheduler.names.${form.plan}`)}</b></span>
              <span><b className="font-display text-[22px]">{price.label}</b> <span className="text-muted">{t(`scheduler.plans.per.${price.period}`)}</span> {price.regular_label && <s className="text-muted">{price.regular_label}</s>}</span>
            </div>
            <div className="hidden justify-between gap-3 text-[14px] text-muted lg:flex">
              <span>{form.channels.map((c) => t(c === 'whatsapp' ? 'scheduler.form.wa' : 'scheduler.form.mail')).join(' + ')}</span>
              <span>{t('scheduler.form.daily', { when: timesText(form.times, t) })}</span>
            </div>
            {failed && <p role="alert" className="m-0 text-[14px] font-medium text-critical">{failed}</p>}
            {Object.keys(errors).length > 0 && <p role="alert" className="m-0 text-[14px] font-medium text-critical">{t('scheduler.form.errorTitle')}</p>}
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="inline-flex min-h-[58px] items-center justify-center gap-2.5 rounded-full bg-saffron px-6 font-display text-[21px] font-bold text-ink transition-transform active:scale-[.98] disabled:opacity-70"
            >
              {busy && <span aria-hidden="true" className="sched-spin size-5 rounded-full border-[3px] border-ink/30 border-t-ink" />}
              {paid && !planChanged ? t('scheduler.form.save') : t('scheduler.form.pay', { price: price.label })}
              {!busy && <Icons.ArrowRight size={20} />}
            </button>
            {!paid && <span className="hidden text-center text-[13px] text-muted lg:block">{t('scheduler.form.payNote', { every })}</span>}
          </div>
        </aside>
      </div>
    </main>
  )
}

// ── /schedule/pay ──────────────────────────────────────────────────────────
export function SchedulePay() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [schedule] = useSchedule()
  const [state, setState] = useState('idle')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (schedule === null) navigate('/schedule', { replace: true })
    else if (schedule && PAID.includes(schedule.status)) navigate('/schedule', { replace: true })
  }, [schedule, navigate])
  if (!schedule) return <Loading />

  const s = schedule
  const india = s.region === 'in'
  const pay = async () => {
    setState('busy')
    setMessage('')
    try {
      const r = await startCheckout()
      if (r.provider === 'dev' || r.provider === 'admin') return navigate('/schedule/done')
      if (r.provider === 'stripe') {
        window.location.assign(r.url)
        return
      }
      const Razorpay = await loadRazorpay()
      const rzp = new Razorpay({
        key: r.key_id,
        subscription_id: r.subscription_id,
        name: r.name,
        description: t(`scheduler.names.${s.plan}`),
        prefill: { name: user?.name || '', email: s.email || user?.email || '', contact: s.whatsapp || user?.phone || '' },
        theme: { color: '#E2611C' },
        handler: async (resp) => {
          try {
            await confirmPayment(resp)
            navigate('/schedule/done')
          } catch {
            setState('idle')
            setMessage(t('scheduler.pay.failed'))
          }
        },
        modal: { ondismiss: () => { setState('idle'); setMessage(t('scheduler.pay.closed')) } },
      })
      rzp.on('payment.failed', () => { setState('idle'); setMessage(t('scheduler.pay.failed')) })
      rzp.open()
    } catch (err) {
      setState('idle')
      setMessage(err?.status === 503 ? t('scheduler.pay.unavailable') : t('scheduler.pay.failed'))
    }
  }

  const rows = [
    ['where', s.channels.map((c) => (c === 'whatsapp' ? `WhatsApp · ${s.whatsapp}` : `${t('scheduler.form.mail')} · ${s.email}`)).join(', ')],
    ['when', t('scheduler.form.daily', { when: timesText(s.times, t) })],
    ['what', whatText(s, t, i18n.language).join(' / ')],
    ['card', `${t(`scheduler.form.${s.card.look}`)} · ${t(`scheduler.form.${s.card.layout}`)}`],
  ]
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-6 pb-14 sm:px-10 sm:pt-8">
      <StepRail step={2} />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_460px]">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="hd m-0 text-[clamp(40px,5.5vw,52px)]">{t('scheduler.pay.title')}</h1>
            <p className="m-0 text-[17px] text-ink-2">{t('scheduler.pay.sub', { every: t(`scheduler.plans.every.${s.period || 'month'}`) })}</p>
          </div>
          <div className="sched-rise flex flex-col gap-4 rounded-[24px] border-[1.5px] border-line bg-card p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-saffron"><Icons.Lock size={20} /></span>
              <b className="font-display text-[22px]">{india ? t('scheduler.pay.methods') : t('scheduler.pay.methodsWorld')}</b>
            </div>
            <div className="flex flex-wrap gap-2">
              {(india ? ['UPI AutoPay', 'PhonePe', 'Google Pay', 'Paytm', 'BHIM', 'Card', 'Netbanking'] : ['Visa', 'Mastercard', 'Amex', 'Apple Pay', 'Google Pay']).map((m) => (
                <span key={m} className="rounded-full border-[1.5px] border-line bg-white px-3.5 py-1.5 text-[15px] font-semibold">{m}</span>
              ))}
            </div>
            <p className="m-0 text-[14px] text-muted">{t('scheduler.pay.secure', { gateway: india ? 'Razorpay' : 'Stripe' })}</p>
          </div>
          {message && <p role="alert" className="m-0 rounded-[18px] border-[1.5px] border-critical bg-card p-4 text-[15px] text-critical">{message}</p>}
          <div className="hidden max-w-[380px] flex-col gap-2 lg:flex">
            <span className="sched-eyebrow text-[12px] font-semibold text-muted">{t('scheduler.form.preview')}</span>
            <Preview form={s} author={s.card.name || user?.name || ''} role={s.card.role || profileRole(user)} photo="" compact />
          </div>
        </div>

        <aside className="flex flex-col gap-4 rounded-[26px] bg-ink p-6 text-paper">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col">
              <span className="sched-eyebrow text-[12px] text-dark-muted">{t('scheduler.pay.yourPlan')}</span>
              <b className="font-display text-[40px] leading-none">{t(`scheduler.names.${s.plan}`)}</b>
            </div>
            <div className="text-right">
              <b className="font-display text-[40px] leading-none">{s.price.label}</b>
              <div className="text-[14px] text-dark-muted">{s.price.regular_label && <s>{s.price.regular_label}</s>} {t(`scheduler.plans.per.${s.period || 'month'}`)}</div>
            </div>
          </div>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 border-t border-dark-line pt-4 text-[15px]">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-dark-muted">{t(`scheduler.pay.${k}`)}</dt>
                <dd className="m-0">{v}</dd>
              </div>
            ))}
          </dl>
          <Link to="/schedule/setup" className="text-[14px] text-[#F4A574]">{t('scheduler.pay.change')}</Link>
          <div className="flex justify-between border-t border-dark-line pt-3.5 text-[15px]"><span className="text-dark-muted">{t('scheduler.pay.today')}</span><b>{s.price.label}</b></div>
          <div className="-mt-2 flex justify-between text-[15px]"><span className="text-dark-muted">{t('scheduler.pay.then', { every: t(`scheduler.plans.every.${s.period || 'month'}`) })}</span><span>{s.price.label}</span></div>
          <button
            type="button"
            onClick={pay}
            disabled={state === 'busy'}
            className="inline-flex min-h-[60px] items-center justify-center gap-2.5 rounded-full bg-saffron px-6 font-display text-[22px] font-bold text-ink transition-transform active:scale-[.98] disabled:opacity-80"
          >
            {state === 'busy' && <span aria-hidden="true" className="sched-spin size-5 rounded-full border-[3px] border-ink/30 border-t-ink" />}
            {state === 'busy' ? t('scheduler.pay.working') : t('scheduler.pay.cta', { price: s.price.label })}
          </button>
        </aside>
      </div>
    </main>
  )
}

// ── /schedule/done ─────────────────────────────────────────────────────────
export function ScheduleDone() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const lang = i18n.language
  const [params] = useSearchParams()
  const [schedule, setSchedule] = useState(undefined)
  const [sample, setSample] = useState(false)

  useEffect(() => {
    let alive = true
    const sid = params.get('session_id')
    const load = sid ? confirmPayment({ stripe_session_id: sid }) : getSchedule()
    load.then((s) => alive && setSchedule(s || null)).catch(() => getSchedule().then((s) => alive && setSchedule(s || null)))
    return () => { alive = false }
  }, [params])

  if (schedule === undefined) return <Loading />
  if (!schedule || !PAID.includes(schedule.status)) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start gap-4 px-4 py-16 sm:px-10">
        <p className="m-0 text-[18px]">{t('scheduler.pay.failed')}</p>
        <Link to="/schedule/pay" className="font-semibold text-saffron-deep">{t('scheduler.manage.back')} →</Link>
      </main>
    )
  }
  const s = schedule
  const ch = s.channels.map((c) => (c === 'whatsapp' ? 'WhatsApp' : t('scheduler.form.mail'))).join(' + ')
  const when = nextText(s.next_delivery_at, lang, t)
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-10 px-4 pt-8 pb-16 sm:px-10 lg:grid-cols-2 lg:pt-14">
      <div className="flex flex-col gap-5">
        <StepRail step={3} />
        <span className="sched-burst grid size-[88px] place-items-center rounded-full bg-saffron shadow-[0_0_0_14px_var(--color-saffron-tint)]"><Icons.Check size={44} /></span>
        <h1 className="hd m-0 text-[clamp(48px,7vw,64px)]">{t('scheduler.done.title')}</h1>
        <p className="m-0 max-w-[540px] text-[19px] leading-relaxed text-ink-2">{t('scheduler.done.sub', { when, ch })}</p>
        <div className="sched-tick flex flex-col gap-2.5">
          <div className="flex items-center gap-3.5 rounded-[18px] border-[1.5px] border-line bg-card px-4 py-3.5">
            <span className="grid size-8 place-items-center rounded-full bg-ink text-paper"><Icons.Check size={16} /></span>
            <span className="flex flex-col leading-tight"><b className="font-display text-[19px]">{t('scheduler.done.paid', { price: s.price.label })}</b><span className="text-[14px] text-muted">{t('scheduler.done.paidSub')}</span></span>
          </div>
          <div className="flex items-center gap-3.5 rounded-[18px] border-[1.5px] border-line bg-card px-4 py-3.5">
            <span className="grid size-8 place-items-center rounded-full bg-ink text-paper"><Icons.Check size={16} /></span>
            <span className="flex flex-col leading-tight"><b className="font-display text-[19px]">{t('scheduler.done.linked', { ch })}</b><span className="text-[14px] text-muted">{[s.whatsapp, s.email].filter(Boolean).join(' · ')}</span></span>
          </div>
          <div className="flex items-center gap-3.5 rounded-[18px] bg-ink px-4 py-3.5 text-paper">
            <span className="grid size-8 place-items-center rounded-full bg-saffron text-ink"><Clock size={17} /></span>
            <span className="flex flex-col leading-tight"><b className="font-display text-[19px]">{t('scheduler.done.first', { when })}</b><span className="text-[14px] text-dark-muted">{t('scheduler.done.firstSub')}</span></span>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={sample}
            onClick={async () => { setSample(true); await sendSample().catch(() => {}) }}
            className="min-h-14 rounded-full bg-saffron px-6 font-display text-[20px] font-bold text-ink disabled:opacity-80"
          >
            {sample ? t('scheduler.done.sampleSent') : t('scheduler.done.sample')}
          </button>
          <Link to="/schedule" className="inline-flex min-h-14 items-center rounded-full border-[1.5px] border-ink px-6 font-display text-[20px] font-semibold text-ink no-underline">{t('scheduler.done.manage')}</Link>
        </div>
      </div>
      <div className="flex flex-col gap-3.5 lg:pt-16">
        <span className="sched-eyebrow text-[13px] font-semibold text-muted">{t('scheduler.done.next')}</span>
        {[['n1t', 'n1'], ['n2t', 'n2'], ['n3t', 'n3']].map(([h, b]) => (
          <div key={h} className="sched-rise rounded-[20px] border-[1.5px] border-line bg-card p-5">
            <b className="font-display text-[22px]">{t(`scheduler.done.${h}`, { when: timesText(s.times, t) })}</b>
            <p className="m-0 mt-1 text-[15px] leading-relaxed text-ink-2">{t(`scheduler.done.${b}`, { every: t(`scheduler.plans.every.${s.period || 'month'}`) })}</p>
          </div>
        ))}
        <div className="mt-2 max-w-[360px]"><Preview form={s} author={s.card.name || user?.name || ''} role={s.card.role || profileRole(user)} photo="" compact /></div>
      </div>
    </main>
  )
}


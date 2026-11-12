import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Icons, PlatformLogo } from '../sb'

// The team's number for war-room enquiries (shared at the team's request).
const PHONE_DISPLAY = '+44 7306 687100'
const PHONE_E164 = '+447306687100'

/**
 * "Open your war room": a war room is set up with the team, so the button
 * opens this, with the number to call or message on WhatsApp. A modal
 * dialog: focus moves in, Tab stays inside, Escape or the backdrop closes it.
 */
export default function WarRoomContact({ open, onClose }) {
  const { t } = useTranslation()
  const k = (key) => t(`landing.warroom.${key}`)
  const ref = useRef(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const prev = document.activeElement
    ref.current?.querySelector('a, button')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !ref.current) return
      const items = [...ref.current.querySelectorAll('a, button')]
      const first = items[0]
      const last = items.at(-1)
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  const copy = () => {
    navigator.clipboard?.writeText(PHONE_DISPLAY).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }).catch(() => {})
  }
  const wa = `https://wa.me/${PHONE_E164.slice(1)}?text=${encodeURIComponent(k('contactMessage'))}`

  return createPortal(
    <div className="wr-modal fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="wr-modal-bg absolute inset-0 bg-[rgba(21,18,14,.62)] backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wr-contact-h"
        className="wr-modal-card relative w-full max-w-[440px] overflow-hidden rounded-t-[28px] bg-ink text-dark-text shadow-[0_40px_90px_-30px_rgba(0,0,0,.9)] sm:rounded-[28px]"
      >
        <div aria-hidden="true" className="absolute -top-28 -right-24 size-[300px] rounded-full bg-[#E2611C]/25 blur-[90px]" />
        <div className="relative flex flex-col gap-5 p-6 pb-[max(24px,env(safe-area-inset-bottom))] sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E2611C]/50 bg-[#E2611C]/12 px-3 py-1 font-mono text-[12px] font-semibold tracking-[.08em] text-[#F5C49A] uppercase">
              <span className="size-2 rounded-full bg-[#F07A1A]" />
              {k('eyebrow')}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={k('contactClose')}
              className="grid size-11 shrink-0 place-items-center rounded-full border border-dark-line text-dark-text hover:bg-[rgba(243,238,228,.08)]"
            >
              <Icons.Close size={20} />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <h2 id="wr-contact-h" className="hd m-0 text-[40px] leading-none sm:text-[46px]">{k('contactTitle')}</h2>
            <p className="m-0 text-[16.5px] leading-relaxed text-dark-muted">{k('contactBody')}</p>
          </div>

          <button
            type="button"
            onClick={copy}
            aria-label={`${k('contactCopy')}: ${PHONE_DISPLAY}`}
            className="group flex flex-col items-start gap-1.5 rounded-2xl border border-dark-line bg-[rgba(243,238,228,.05)] px-5 py-4 text-left hover:border-[#E2611C]"
          >
            <span dir="ltr" className="font-mono text-[26px] font-semibold whitespace-nowrap text-paper tabular-nums sm:text-[28px]">{PHONE_DISPLAY}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#F5C49A]">
              {copied ? <Icons.Check size={16} /> : <Icons.Copy size={16} />}
              {copied ? k('contactCopied') : k('contactCopy')}
            </span>
          </button>

          <div className="grid grid-cols-1 gap-2.5">
            <a
              href={`tel:${PHONE_E164}`}
              className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-saffron px-5 text-[17px] font-semibold text-ink no-underline hover:bg-[#F07A1A]"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
              {k('contactCall')}
            </a>
            <a
              href={wa}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-[#25D366] px-5 text-[17px] font-semibold text-[#06210F] no-underline hover:bg-[#2FE277]"
            >
              <PlatformLogo platform="whatsapp" size={20} />
              {k('contactWhatsapp')}
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

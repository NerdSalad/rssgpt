import { useEffect, useId, useRef, useState } from 'react'
import { cx } from '../sb'

/**
 * Button + dropdown menu. Closes on outside click, Escape (returning focus to
 * the trigger) and on choosing an item. `children(close)` renders the items.
 */
export default function Popover({ trigger, label, triggerClassName, menuClassName, align = 'right', children }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const btn = useRef(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrap} className="relative">
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cx('sb-press', triggerClassName)}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          className={cx(
            'app-pop absolute top-[calc(100%+8px)] z-40 flex min-w-48 flex-col rounded-[18px] border-[1.5px] border-ink bg-card p-1.5 shadow-[6px_6px_0_var(--color-ink)]',
            align === 'right' ? 'right-0' : 'left-0',
            menuClassName,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export const menuItemCls =
  'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium text-ink no-underline hover:bg-paper-2 focus-visible:bg-paper-2'

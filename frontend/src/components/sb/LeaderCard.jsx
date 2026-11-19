import { Link } from 'react-router'
import { leaderName, SKINS } from '../../data/leaders'
import { cx } from './util'

/**
 * Leader portrait card (§3, §6). `copy` marks a decorative carousel duplicate:
 * aria-hidden, out of the tab order, no alt text.
 */
export default function LeaderCard({ leader, lang = 'hi', to, onClick, copy = false, width = 248, className }) {
  const s = SKINS[leader.skin]
  const scale = width / 248
  const phHeight = Math.round(250 * scale)
  const role = lang === 'hi' ? leader.roleHi || leader.role : leader.role
  const years = lang === 'hi' ? leader.yearsHi || leader.years : leader.years
  const nameHi = leaderName(leader, 'hi')
  const nameEn = leaderName(leader, 'en')
  const label = `${lang === 'hi' ? nameHi : nameEn}, ${role}`

  const body = (
    <>
      <div
        className="sb-ph relative overflow-hidden rounded-[18px]"
        style={{ height: phHeight, background: s.phBg }}
      >
        <span
          aria-hidden="true"
          className="absolute top-2 left-3 font-display font-bold leading-[.85]"
          style={{ fontSize: Math.round(120 * scale), color: s.initials, opacity: 0.35 }}
        >
          {leader.initials}
        </span>
        <img
          src={leader.img}
          alt=""
          width={Math.round(220 * scale)}
          height={Math.round(235 * scale)}
          loading="lazy"
          decoding="async"
          className="absolute bottom-0 left-1/2 h-[94%] w-auto max-w-[104%] object-contain object-bottom"
        />
      </div>
      <div className="flex flex-col gap-0.5">
        {lang === 'hi' ? (
          <strong className="font-serif text-[18px] leading-[1.5] font-bold">{nameHi}</strong>
        ) : (
          <>
            <strong className="font-display text-[26px] leading-none font-bold uppercase">{nameEn}</strong>
            <span className="font-serif text-[15px] leading-[1.6]" style={{ color: s.sub }}>{nameHi}</span>
          </>
        )}
      </div>
      <div className="flex items-baseline justify-between gap-2 border-t pt-2.5" style={{ borderColor: s.edge }}>
        <span className="text-[14px] leading-snug" style={{ color: s.sub }}>{role}</span>
        <span className="font-mono text-[12px] whitespace-nowrap" style={{ color: s.accent }}>{years}</span>
      </div>
    </>
  )

  const cls = cx('sb-vc flex shrink-0 flex-col gap-3 rounded-[24px] border p-4 text-left no-underline', className)
  const style = { width, background: s.bg, color: s.fg, borderColor: s.edge }

  if (copy) {
    return to ? (
      <Link to={to} className={cls} style={style} aria-hidden="true" tabIndex={-1} draggable={false}>
        {body}
      </Link>
    ) : (
      <div className={cls} style={style} aria-hidden="true">
        {body}
      </div>
    )
  }
  if (to) {
    return (
      <Link to={to} className={cls} style={style} aria-label={label} draggable={false}>
        {body}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls} style={style} aria-label={label}>
        {body}
      </button>
    )
  }
  return (
    <article className={cls} style={style} aria-label={label}>
      {body}
    </article>
  )
}

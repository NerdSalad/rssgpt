import { useId } from 'react';
import './suryoday.css';

/**
 * "Suryoday" logo animation — sun rises, pole stands, flag is hoisted and waves, rays pop.
 * 4.2s loop. Respects prefers-reduced-motion (shows the finished logo, only dots pulse).
 *
 * <SuryodayLoader />                                    ink-on-ink default (glow flag, marigold sun)
 * <SuryodayLoader size={64} color="#15120E" sunColor="#15120E" label="जय श्री राम" />  on saffron
 * <SuryodayLoader loop={false} />                       plays once and holds (use for page transitions)
 */
export default function SuryodayLoader({
  size = 160,
  color = '#F07A1A',
  sunColor = '#F5A524',
  label,
  labelColor = '#EADFCF',
  loop = true,
  className = '',
}) {
  const id = useId().replace(/:/g, '');
  return (
    <div className={`suryoday ${loop ? '' : 'suryoday--once'} ${className}`} role="status" aria-live="polite">
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ overflow: 'visible' }}>
        <defs>
          <clipPath id={`${id}c`}><rect x="0" y="0" width="100" height="82" /></clipPath>
          <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <rect width="100" height="100" fill="#fff" />
            <rect x="44" width="12" height="100" fill="#000" />
          </mask>
        </defs>
        <g clipPath={`url(#${id}c)`}>
          <g className="sy-sun">
            <path d="M24 82 A26 26 0 0 1 76 82 Z" fill={sunColor} mask={`url(#${id}m)`} />
          </g>
        </g>
        <g className="sy-rays">
          <path
            d="M74.5 61.4 L79.9 56.9 M81.5 76.4 L88.4 75.2 M25.5 61.4 L20.1 56.9 M18.5 76.4 L11.6 75.2"
            fill="none" stroke={sunColor} strokeWidth="4.5" strokeLinecap="round"
          />
        </g>
        <path d="M6 82 H94" stroke={color} strokeWidth="5" strokeLinecap="round" />
        <g className="sy-pole">
          <rect x="47.5" y="10" width="5" height="72" rx="2.5" fill={color} />
          <circle cx="50" cy="9" r="4.5" fill={color} />
        </g>
        <g clipPath={`url(#${id}c)`}>
          <g className="sy-flag">
            <path className="sy-wave" d="M52.5 13 L88 25 L66 33 L88 41 L52.5 51 Z" fill={color} />
          </g>
        </g>
      </svg>
      {label && (
        <span className="sy-label" style={{ color: labelColor }}>
          {label}
          <span className="sy-dots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>
        </span>
      )}
    </div>
  );
}

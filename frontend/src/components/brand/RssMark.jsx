import { useId } from 'react';

/**
 * RSS-GPT logo mark — "Surya Uday" (flag rising from the sun).
 *
 * <RssMark size={40} />                         one colour (inherits text colour)
 * <RssMark size={40} color="#E2611C" />         bhagwa on paper
 * <RssMark size={40} color="#F07A1A" sunColor="#F5A524" />   two-tone, ONLY on ink
 * <RssMark size={16} variant="bold" />          favicon-weight, for anything < 24px
 * <RssMark size={96} variant="mudra" />         round seal, for avatars
 * <RssMark size={20} variant="sutra" />         outline, for watermarks
 */
export default function RssMark({
  size = 40,
  variant = 'solid',
  color = 'currentColor',
  sunColor,
  title = 'RSS-GPT',
  decorative = false,
  className,
  style,
}) {
  const id = useId().replace(/:/g, '');
  const sun = sunColor || color;
  const a11y = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': title };

  const poleMask = (mid, x, w) => (
    <mask id={mid} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
      <rect width="100" height="100" fill="#fff" />
      <rect x={x} width={w} height="100" fill="#000" />
    </mask>
  );

  let body;
  if (variant === 'bold') {
    body = (
      <>
        {poleMask(`${id}b`, 40.5, 19)}
        <path d="M20 86 A30 30 0 0 1 80 86 Z" fill={color} mask={`url(#${id}b)`} />
        <rect x="44" y="9" width="12" height="77" rx="6" fill={color} />
        <circle cx="50" cy="8" r="7" fill={color} />
        <path d="M56 13 L93 26 L71 35 L93 45 L56 56 Z" fill={color} />
        <path d="M4 86 H96" stroke={color} strokeWidth="8" strokeLinecap="round" />
      </>
    );
  } else if (variant === 'mudra') {
    body = (
      <>
        <circle cx="50" cy="50" r="45" fill="none" stroke={color} strokeWidth="5" />
        <path d="M10.2 71 H89.8" stroke={color} strokeWidth="4.5" strokeLinecap="round" />
        {poleMask(`${id}m`, 44, 12)}
        <g transform="translate(14 12) scale(0.72)">
          <path d="M24 82 A26 26 0 0 1 76 82 Z" fill={sun} mask={`url(#${id}m)`} />
          <rect x="47.5" y="10" width="5" height="72" rx="2.5" fill={color} />
          <circle cx="50" cy="9" r="4.5" fill={color} />
          <path d="M52.5 13 L88 25 L66 33 L88 41 L52.5 51 Z" fill={color} />
        </g>
      </>
    );
  } else if (variant === 'sutra') {
    body = (
      <>
        <g fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 82 A26 26 0 0 1 46 56.3" />
          <path d="M54 56.3 A26 26 0 0 1 76 82" />
          <path d="M32 82 A18 18 0 0 1 46 64.5" />
          <path d="M54 64.5 A18 18 0 0 1 68 82" />
          <path d="M74.5 61.4 L79.9 56.9 M81.5 76.4 L88.4 75.2 M25.5 61.4 L20.1 56.9 M18.5 76.4 L11.6 75.2" />
          <path d="M6 82 H94" />
          <path d="M50 12 V82" />
          <path d="M50 14 L88 25.5 L66 33 L88 40.5 L50 50.5" />
        </g>
        <circle cx="50" cy="9" r="4" fill={color} />
      </>
    );
  } else {
    body = (
      <>
        {poleMask(`${id}s`, 44, 12)}
        <path d="M24 82 A26 26 0 0 1 76 82 Z" fill={sun} mask={`url(#${id}s)`} />
        <path
          d="M74.5 61.4 L79.9 56.9 M81.5 76.4 L88.4 75.2 M25.5 61.4 L20.1 56.9 M18.5 76.4 L11.6 75.2"
          fill="none" stroke={sun} strokeWidth="4.5" strokeLinecap="round"
        />
        <path d="M6 82 H94" stroke={color} strokeWidth="5" strokeLinecap="round" />
        <rect x="47.5" y="10" width="5" height="72" rx="2.5" fill={color} />
        <circle cx="50" cy="9" r="4.5" fill={color} />
        <path d="M52.5 13 L88 25 L66 33 L88 41 L52.5 51 Z" fill={color} />
      </>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={style} {...a11y}>
      {!decorative && <title>{title}</title>}
      {body}
    </svg>
  );
}

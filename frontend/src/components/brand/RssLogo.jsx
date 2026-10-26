import RssMark from './RssMark';

/**
 * Full RSS-GPT logo: Surya Uday mark + "RSS·GPT" wordmark (live text in Khand 700,
 * which the site already loads). Use this in headers, auth pages, the sidebar and footer.
 *
 * tone="paper"   (default) bhagwa mark, ink text   — on #F3EEE4 / white
 * tone="ink"     two-tone mark, paper text          — on #15120E
 * tone="saffron" ink mark, ink text, paper dot      — on #E2611C
 *
 * The mark is 1.3× the text size; the gap is ~0.18× the mark.
 */
const TONES = {
  paper: { mark: '#E2611C', sun: undefined, text: '#15120E', dot: '#E2611C' },
  ink: { mark: '#F07A1A', sun: '#F5A524', text: '#F3EEE4', dot: '#F07A1A' },
  saffron: { mark: '#15120E', sun: undefined, text: '#15120E', dot: '#F3EEE4' },
};

export default function RssLogo({ size = 28, tone = 'paper', stacked = false, tagline, className = '' }) {
  const t = TONES[tone] || TONES.paper;
  const markSize = Math.round(size * (stacked ? 1.8 : 1.3));
  return (
    <span
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', flexDirection: stacked ? 'column' : 'row', gap: stacked ? size * 0.25 : markSize * 0.18 }}
      aria-label="RSS-GPT"
      role="img"
    >
      <RssMark size={markSize} color={t.mark} sunColor={t.sun} decorative />
      <span
        aria-hidden="true"
        style={{ fontFamily: "'Khand', sans-serif", fontWeight: 700, fontSize: size, lineHeight: 1, color: t.text, letterSpacing: 0 }}
      >
        RSS<span style={{ color: t.dot }}>·</span>GPT
      </span>
      {stacked && tagline && (
        <span aria-hidden="true" style={{ fontFamily: "'Martel', serif", fontSize: size * 0.4, lineHeight: 1.5, color: tone === 'ink' ? '#EADFCF' : '#3B352D' }}>
          {tagline}
        </span>
      )}
    </span>
  );
}

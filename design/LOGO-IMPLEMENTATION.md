# RSS-GPT — Logo implementation: "Surya Uday"

Hand this file to Claude Code together with the folders next to it. It replaces the old `logo.png` everywhere with the new **Surya Uday** mark: a bhagwa dhwaj rising from the centre of a half sun, over a horizon.

The design reference is the "Uday · variations & family" board on the RSS-GPT canvas page.

---

## 0. What's in this kit

```
public/
  favicon.svg               bold mark, switches to a brighter saffron on dark browser chrome
  favicon.ico               16 / 32 / 48
  favicon-16.png  favicon-32.png  favicon-48.png
  apple-touch-icon.png      180, ink background, two-tone mark
  icon-192.png  icon-512.png  icon-maskable-512.png
  site.webmanifest
  brand/
    logo-horizontal.svg       on light backgrounds (text outlined, no font needed)
    logo-horizontal-dark.svg  on ink
    mark.svg                  bhagwa mark
    mark-dark.svg             two-tone mark for ink
    og-image.png              1200×630 share card
    social-avatar-800.png     Mudra seal for X / WhatsApp / Facebook DP
src/components/brand/
  RssMark.jsx               the mark as a React component (4 variants)
  RssLogo.jsx               mark + "RSS·GPT" wordmark (3 tones, horizontal or stacked)
  SuryodayLoader.jsx        the animated logo
  suryoday.css
source-svg/                 every colour and lockup as a standalone SVG (for print, merch, Canva, partners)
```

Copy `public/*` into `frontend/public/` and `src/components/brand/*` into `frontend/src/components/brand/`.

---

## 1. Rules

| Use | Version |
|---|---|
| Main logo everywhere (header, auth pages, sidebar, footer) | `RssLogo` (mark = **solid Surya Uday**) |
| Anything under 24px: favicon, browser tab, tiny badges | `variant="bold"` |
| Round avatars and profile pictures | `variant="mudra"` |
| Watermark on generated posts | `variant="sutra"`, at 18–22px |
| Loader, hero and video intro | `SuryodayLoader` |

**Colours**

| Name | Hex | Use |
|---|---|---|
| Bhagwa | `#E2611C` | the mark on paper or white |
| Bhagwa glow | `#F07A1A` | the mark on ink (`#15120E`) |
| Marigold | `#F5A524` | the **sun only**, and **only on ink** (two-tone) |
| Ink | `#15120E` | the mark on saffron |
| Paper | `#F3EEE4` | the mark on a saffron photo or overlay |

- The flag is always bhagwa (or ink/paper when it sits on bhagwa). Never recolour the flag to marigold, green, blue or a gradient.
- Don't rotate, stretch, outline or drop-shadow the mark.
- Don't put the mark over a busy photo without a solid tile behind it.
- Clear space is at least 25% of the mark's height on all sides.
- Minimum sizes are 24px for the solid mark (use `bold` below that) and 96px wide for the horizontal logo.

---

## 2. `index.html` head

Replace the four `logo.png` lines with:

```html
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="#E2611C" />
<meta property="og:image" content="https://rssgpt.in/brand/og-image.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="https://rssgpt.in/brand/og-image.png" />
```

Leave the old `public/logo.png` in place until every reference to it is gone: `grep -rn "logo.png" src index.html`. Then delete it.

---

## 3. Swap the logo in the UI

Replace every old logo `<img>` with the components:

```jsx
import RssLogo from '@/components/brand/RssLogo';   // or a relative path
import RssMark from '@/components/brand/RssMark';

<RssLogo size={28} />                       // landing / app header on paper
<RssLogo size={28} tone="ink" />            // dark sections, footer
<RssLogo size={44} stacked tagline={t('brand.tagline')} />   // login and signup cards
<RssMark size={36} color="#E2611C" />       // sidebar, collapsed state
<RssMark size={20} variant="sutra" color="#B8470C" decorative />  // post watermark
```

Places to check:

- landing nav, footer, the language pop-up;
- the login page and the 4 signup steps;
- the app sidebar (expanded → `RssLogo`, collapsed → `RssMark`);
- the phone header;
- the post preview and download watermark, plus the canvas export, so the watermark is baked into the image.

Add the tagline to i18n:

| Key | EN | HI |
|---|---|---|
| `brand.tagline` | A new dawn · your voice | नया सवेरा · आपकी आवाज़ |

---

## 4. Loader: put the logo into `TransitionLoader`

Addendum 2 built `src/components/sb/TransitionLoader.jsx` with a **diya** on a saffron curtain. Replace the diya with the animated logo so the brand appears at every transition. Keep everything else from Addendum 2: the curtain, headline, steps, progress bar, marquee and timings.

```jsx
import SuryodayLoader from '@/components/brand/SuryodayLoader';

// in place of the diya (220px slot), on the saffron curtain:
<SuryodayLoader size={220} color="#15120E" sunColor="#15120E" loop={false} />
```

- On the saffron curtain the mark is **ink, one colour**.
- `loop={false}` plays the rise once (about 2.6s), then holds the finished logo while the flag keeps waving. That fits `run()`, which waits at least 900ms.
- For the **page** variant (short waits), use `size={120}`.
- For a standalone full-screen loader on ink (app boot, `Suspense` fallback):

```jsx
<div className="fixed inset-0 grid place-items-center bg-[#15120E]">
  <SuryodayLoader size={180} label={t('loader.dawn')} />
</div>
```

| Key | EN | HI |
|---|---|---|
| `loader.dawn` | Getting a new dawn ready | नया सवेरा तैयार हो रहा है |

**Motion summary:** 4.2s loop.

| Part | Timing |
|---|---|
| Sun rises from behind the horizon | 0–28% |
| Pole grows | 18–38% |
| Flag hoisted | 34–62% |
| Rays pop | 58–70% |
| Flag waves | continuously, 2.1s |

`prefers-reduced-motion` shows the finished logo with no movement.

---

## 5. Checks

- [ ] The favicon is crisp at 16px in Chrome and Safari, and switches to the brighter saffron in dark mode.
- [ ] "Add to Home Screen" on Android and iOS shows the ink icon with the two-tone mark, and it isn't cropped (maskable).
- [ ] Sharing `rssgpt.in` on WhatsApp and X shows `og-image.png`.
- [ ] No `logo.png` references remain.
- [ ] Every `RssMark` on one page renders correctly. Each uses `useId()` for its mask, so ids never clash.
- [ ] The loader holds a steady 60fps on a mid-range Android. Only transform and opacity are animated.
- [ ] With reduced motion on, nothing moves.
- [ ] Hindi mode shows the Hindi tagline and loader text.

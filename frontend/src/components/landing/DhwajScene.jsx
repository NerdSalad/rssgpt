import { useEffect, useId, useRef } from 'react'
import { useReducedMotion } from '../sb'

// The swallow-tailed flag at rest, as four edges (cubic curves): top, the upper tail's
// underside, the lower tail's top, bottom. The pole is at x = 128.
const POLE = 128
const EDGES = [
  [[128, 84], [236, 66], [362, 138], [522, 196]],
  [[522, 196], [442, 204], [366, 210], [292, 214]],
  [[292, 214], [362, 248], [432, 290], [502, 330]],
  [[502, 330], [382, 332], [250, 362], [128, 348]],
]
const at = (p, u, k) => {
  const v = 1 - u
  return v * v * v * p[0][k] + 3 * v * v * u * p[1][k] + 3 * v * u * u * p[2][k] + u * u * u * p[3][k]
}
// Each edge ends where the next begins; the last corner, back at the pole, is added.
const POINTS = [...EDGES.flatMap((e) => Array.from({ length: 24 }, (_, i) => [at(e, i / 24, 0), at(e, i / 24, 1)])), [POLE, 348]]

// Where along the wave a point is: it travels from the pole to the tails.
const phase = (s, time) => 7.2 * s - 2.7 * time

/** The cloth's outline at a moment: still at the pole, the wave growing towards the tails. */
function flagPath(time) {
  return `M${POINTS.map(([x, y]) => {
    const s = (x - POLE) / 394
    const w = Math.sin(phase(s, time)) + 0.3 * Math.sin(phase(s, time) * 1.7 + 1)
    return `${(x - 5 * s * Math.cos(phase(s, time))).toFixed(1)},${(y + 15 * s * w).toFixed(1)}`
  }).join('L')}Z`
}

// Light on the side of a fold that faces the sun, shade on the other: one wavelength
// of the wave, repeated along the cloth and slid with it. [offset, colour, opacity]
const WAVELENGTH = (2 * Math.PI / 7.2) * 394
const FOLDS = Array.from({ length: 13 }, (_, i) => {
  const slope = Math.cos((i / 12) * 2 * Math.PI)
  return slope > 0 ? [i / 12, '#FFF1DC', 0.3 * slope] : [i / 12, '#5B2408', -0.34 * slope]
})
const foldShift = (time) => `translate(${(((2.7 * time) / (2 * Math.PI)) % 1 * WAVELENGTH).toFixed(1)} 0)`

const RAYS = Array.from({ length: 48 }, (_, i) => (i * 360) / 48)

/**
 * Hero art: sunrise over the Ram Mandir with the Bhagwa Dhwaj flying above it.
 * Drawn here (not a photo), so it is ours to use and stays sharp at any size.
 * Nothing is drawn over the flag itself. The horizon runs on past the drawing,
 * so on a wide screen the scene is the whole first screen (.lp-scene).
 * Every moving part is an <svg> of its own, so the browser moves it as a layer and
 * only the flag is ever redrawn (as groups of one <svg>, all of it was, every frame).
 * The cloth is a travelling wave worked out up to 60 times a second, only while it
 * is on screen; reduced motion gets it still.
 */
export default function DhwajScene({ label, className }) {
  const reduced = useReducedMotion()
  const flag = useRef(null)
  // Gradient ids per instance: the hero draws this twice (phone, desktop), and a
  // url(#id) resolves to the first match in the page, which may be the hidden copy.
  const p = `dz${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  useEffect(() => {
    if (reduced) return undefined
    const cloth = flag.current.querySelectorAll('.dz-cloth')
    const folds = flag.current.querySelector('.dz-folds')
    let raf = 0
    let last = 0
    const draw = (now) => {
      raf = requestAnimationFrame(draw)
      if (now - last < 14) return
      last = now
      const time = now / 1000
      const d = flagPath(time)
      cloth.forEach((el) => el.setAttribute('d', d))
      folds.setAttribute('gradientTransform', foldShift(time))
    }
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      if (e.isIntersecting) raf = requestAnimationFrame(draw)
    })
    io.observe(flag.current)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [reduced])

  // One layer: the drawing's 600 x 700 frame, whatever the part of it it holds.
  const layer = { viewBox: '0 0 600 700', 'aria-hidden': true }

  return (
    <div role={label ? 'img' : undefined} aria-label={label || undefined} className={className}>
      <div className="dz-stage">
        {/* The rising sun, with fine rays and rings around it. */}
        <div className="dz-far">
          <svg {...layer} className="dz-glow">
            <defs>
              <radialGradient id={`${p}-sun`} cx="300" cy="600" r="330" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#FFD58A" />
                <stop offset=".45" stopColor="#F9B266" stopOpacity=".7" />
                <stop offset="1" stopColor="#F9B266" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="300" cy="600" r="330" fill={`url(#${p}-sun)`} />
          </svg>
          <div className="dz-halo">
            <svg {...layer}>
              <g fill="none" stroke="#C8571A" strokeWidth="1">
                <circle cx="300" cy="560" r="232" opacity=".45" />
                <circle cx="300" cy="560" r="244" opacity=".3" strokeDasharray="2 9" strokeLinecap="round" strokeWidth="2.4" />
                <circle cx="300" cy="560" r="352" opacity=".28" />
              </g>
            </svg>
            {/* The rays fade with distance from the sun, so the fade can turn with them. */}
            <svg {...layer} className="dz-rays">
              <defs>
                <radialGradient id={`${p}-fade`} cx="300" cy="560" r="520" gradientUnits="userSpaceOnUse">
                  <stop offset=".3" stopColor="#FFF" />
                  <stop offset="1" stopColor="#FFF" stopOpacity="0" />
                </radialGradient>
                <mask id={`${p}-mask`} maskUnits="userSpaceOnUse" x="-260" y="0" width="1120" height="1120">
                  <rect x="-260" y="0" width="1120" height="1120" fill={`url(#${p}-fade)`} />
                </mask>
              </defs>
              <g mask={`url(#${p}-mask)`} stroke="#C8571A" strokeWidth="1" opacity=".42">
                {RAYS.map((a, i) => <path key={a} d={`M300,${i % 2 ? 306 : 296} L300,${i % 2 ? 222 : 120}`} transform={`rotate(${a} 300 560)`} />)}
              </g>
            </svg>
          </div>
          <svg {...layer} className="dz-sun">
            <defs>
              <linearGradient id={`${p}-disc`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#FFE2A0" />
                <stop offset="1" stopColor="#F79A45" />
              </linearGradient>
            </defs>
            <circle cx="300" cy="560" r="196" fill={`url(#${p}-disc)`} />
          </svg>
        </div>

        {/* Birds going home across the morning. */}
        <svg {...layer} className="dz-birds" fill="none" stroke="#5B2408" strokeWidth="2" strokeLinecap="round">
          {[[0, 0, 1], [34, 14, .8], [-30, 20, .75], [66, 34, .65]].map(([x, y, k]) => (
            <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M-11,-5 Q-5,-7 0,0 Q5,-7 11,-5" />
          ))}
        </svg>

        {/* Low hills, pale with distance. */}
        <svg {...layer} className="dz-mid">
          <path d="M-1700,690 L-1700,650 C-1500,612 -1330,640 -1180,632 C-1010,622 -900,598 -740,622 C-600,642 -470,606 -330,614 C-190,622 -90,640 40,628 C220,612 420,604 600,626 C760,642 900,604 1700,630 L1700,690 Z" fill="#EDB383" opacity=".5" />
          <path d="M-1700,690 L-1700,668 C-1420,640 -1240,664 -1020,656 C-820,648 -700,632 -520,650 C-340,668 -180,644 20,654 C260,664 460,640 660,652 C900,666 1200,640 1700,660 L1700,690 Z" fill="#DE9A62" opacity=".45" />
        </svg>

        <svg {...layer} className="dz-temple">
          <defs>
            <linearGradient id={`${p}-stone`} x1="0" y1="400" x2="0" y2="700" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#7A3210" />
              <stop offset="1" stopColor="#3E1705" />
            </linearGradient>
          </defs>
          {/* Ram Mandir, Nagara style: the tall central shikhara with its kalash and
              flag, stepped shikharas and mandap roofs either side, on a plinth. */}
          <g fill={`url(#${p}-stone)`}>
            {/* Main shikhara: broad and curved, with its amalaka, kalash and dhwaj. */}
            <path d="M300,384 L300,410" stroke="#5B2408" strokeWidth="2.5" />
            <path d="M301,384 L324,391 L301,398 Z" fill="#D2550F" />
            <path d="M300,408 C290,411 288,418 291,424 L309,424 C312,418 310,411 300,408 Z" />
            <ellipse cx="300" cy="430" rx="19" ry="7" />
            <path d="M244,600 C244,528 262,470 290,438 L310,438 C338,470 356,528 356,600 Z" />
            {/* Urushringas: the half-shikharas that lean on the main tower. */}
            {[250, 350].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="500" rx="9" ry="4" />
                <path d={`M${x - 28},600 C${x - 28},560 ${x - 18},522 ${x - 5},504 L${x + 5},504 C${x + 18},522 ${x + 28},560 ${x + 28},600 Z`} />
              </g>
            ))}
            {/* Mandap domes either side, each with its finial. */}
            {[
              [190, 528, 72],
              [410, 528, 72],
              [128, 556, 54],
              [472, 556, 54],
            ].map(([x, top, w]) => (
              <g key={x}>
                <path d={`M${x},${top - 20} C${x - 5},${top - 15} ${x - 5},${top - 9} ${x},${top - 6} C${x + 5},${top - 9} ${x + 5},${top - 15} ${x},${top - 20} Z`} />
                <ellipse cx={x} cy={top - 2} rx={w * 0.14} ry="3.5" />
                <path d={`M${x - w / 2},592 C${x - w / 2},${top + 30} ${x - w * 0.18},${top} ${x},${top} C${x + w * 0.18},${top} ${x + w / 2},${top + 30} ${x + w / 2},592 Z`} />
              </g>
            ))}
            <rect x="94" y="588" width="412" height="14" rx="2" />
            <rect x="84" y="602" width="432" height="16" />
            <rect x="70" y="618" width="460" height="20" />
            <path d="M58,638 L542,638 L558,664 L42,664 Z" />
            <rect x="30" y="664" width="540" height="36" />
          </g>
          {/* Carving lines: ribs on the shikharas, tiers on the domes. */}
          <g fill="none" stroke="#8A3A12" strokeWidth="1.6" opacity=".8">
            <path d="M300,442 L300,600" />
            <path d="M284,446 C266,486 258,540 258,600" />
            <path d="M316,446 C334,486 342,540 342,600" />
            <path d="M250,508 L250,600" />
            <path d="M350,508 L350,600" />
            {[
              [190, 528, 72],
              [410, 528, 72],
              [128, 556, 54],
              [472, 556, 54],
            ].map(([x, top, w]) => (
              <path key={x} d={`M${x - w * 0.36},${top + 22} Q${x},${top + 14} ${x + w * 0.36},${top + 22} M${x - w * 0.44},${top + 40} Q${x},${top + 32} ${x + w * 0.44},${top + 40}`} />
            ))}
            <path d="M94,588 L506,588 M84,602 L516,602 M70,618 L530,618" />
          </g>
          {/* Pillars and arches of the mandap, cut out of the silhouette. */}
          <g fill="#F9B266" opacity=".55">
            {[128, 158, 188, 218, 352, 382, 412, 442].map((x) => (
              <path key={x} d={`M${x},638 L${x},624 C${x},618 ${x + 16},618 ${x + 16},624 L${x + 16},638 Z`} />
            ))}
            <path d="M282,664 L282,646 C282,632 318,632 318,646 L318,664 Z" />
          </g>
        </svg>

        {/* The ground runs on past the drawing to the edges of the screen. */}
        <svg {...layer}><rect x="-1700" y="686" width="3400" height="16" fill="#3E1705" /></svg>

        {/* The pole, with its kalash finial. It stands in front of the temple's left wing. */}
        <svg {...layer} className="dz-pole">
          <defs>
            <linearGradient id={`${p}-pole`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8A5A1C" />
              <stop offset=".45" stopColor="#E9C46A" />
              <stop offset="1" stopColor="#7A4C14" />
            </linearGradient>
            <linearGradient id={`${p}-gold`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FBE08A" />
              <stop offset="1" stopColor="#C98B1E" />
            </linearGradient>
          </defs>
          <rect x="121" y="72" width="11" height="628" rx="5" fill={`url(#${p}-pole)`} />
          <path d="M126.5,38 C118,48 116,58 126.5,66 C137,58 135,48 126.5,38 Z" fill={`url(#${p}-gold)`} />
          <ellipse cx="126.5" cy="70" rx="11" ry="5" fill={`url(#${p}-gold)`} />
        </svg>

        {/* The Bhagwa Dhwaj, its soft shadow first. */}
        <svg {...layer} ref={flag} className="dz-flag">
          <defs>
            <linearGradient id={`${p}-cloth`} x1="128" y1="0" x2="522" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#F58F2F" />
              <stop offset=".55" stopColor="#EA6A1C" />
              <stop offset="1" stopColor="#D2550F" />
            </linearGradient>
            <linearGradient id={`${p}-folds`} className="dz-folds" x1="128" y1="0" x2={128 + WAVELENGTH} y2="35" gradientUnits="userSpaceOnUse" spreadMethod="repeat" gradientTransform={foldShift(0)}>
              {FOLDS.map(([at, color, opacity]) => <stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />)}
            </linearGradient>
          </defs>
          <path className="dz-cloth" d={flagPath(0)} fill="#5B2408" opacity=".1" transform="translate(6 16)" />
          <path className="dz-cloth" d={flagPath(0)} fill={`url(#${p}-cloth)`} />
          <path className="dz-cloth" d={flagPath(0)} fill={`url(#${p}-folds)`} />
        </svg>
      </div>
    </div>
  )
}

import { useId } from 'react'
import { useReducedMotion } from '../sb'

// Two shapes of the same swallow-tailed flag; the cloth moves between them.
// Pole at x=128; the upper tail is the longer one, as on the Bhagwa Dhwaj.
const FLAG_A =
  'M128,84 C232,58 362,138 522,196 C442,204 366,210 292,214 C362,248 432,290 502,330 C382,332 250,362 128,348 Z'
const FLAG_B =
  'M128,84 C244,108 352,118 516,182 C440,198 356,212 286,218 C364,244 444,268 508,318 C382,348 252,330 128,348 Z'
const FLAG_C =
  'M128,84 C226,74 370,128 526,204 C444,206 368,212 296,212 C360,252 428,302 498,338 C380,326 248,352 128,348 Z'

/**
 * Hero art: the Bhagwa Dhwaj on its pole, a rising sun, and the Ram Mandir in
 * silhouette on the horizon. Drawn here (not a photo), so it is ours to use and
 * stays sharp at any size. The temple sits below the flag: nothing is drawn
 * over the flag itself.
 */
export default function DhwajScene({ label, className }) {
  const reduced = useReducedMotion()
  // Gradient ids per instance: the hero draws this twice (phone background,
  // desktop panel), and a url(#id) resolves to the first match in the page,
  // which is inside the hidden copy, so the visible flag and pole went blank.
  const p = `dz${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const sweep = '0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1'
  return (
    <svg viewBox="0 0 600 700" preserveAspectRatio="xMidYMax meet" role="img" aria-label={label} className={className}>
      <defs>
        <radialGradient id={`${p}-sun`} cx="300" cy="640" r="300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFD58A" />
          <stop offset=".45" stopColor="#F9B266" stopOpacity=".75" />
          <stop offset="1" stopColor="#F9B266" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${p}-cloth`} x1="128" y1="0" x2="522" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F28A2E" />
          <stop offset=".55" stopColor="#E8691E" />
          <stop offset="1" stopColor="#D2550F" />
        </linearGradient>
        {/* Soft folds that travel along the cloth. */}
        <linearGradient id={`${p}-folds`} x1="128" y1="0" x2="522" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset=".18" stopColor="#FFF" stopOpacity=".22" />
          <stop offset=".36" stopColor="#000" stopOpacity=".12" />
          <stop offset=".56" stopColor="#FFF" stopOpacity=".18" />
          <stop offset=".76" stopColor="#000" stopOpacity=".14" />
          <stop offset="1" stopColor="#FFF" stopOpacity=".1" />
          {!reduced && (
            <animateTransform attributeName="gradientTransform" type="translate" values="-40 0;40 0;-40 0" dur="5s" repeatCount="indefinite" />
          )}
        </linearGradient>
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

      {/* Rising sun behind the temple. */}
      <circle cx="300" cy="640" r="300" fill={`url(#${p}-sun)`} />
      <circle cx="300" cy="640" r="150" fill="#FFC56E" opacity=".55" />

      {/* Ram Mandir, Nagara style: the tall central shikhara with its kalash and
          flag, stepped shikharas and mandap roofs either side, on a plinth. */}
      <g fill="#5B2408">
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

      {/* The pole, with its kalash finial. It stands in front of the temple's left wing. */}
      <rect x="121" y="72" width="11" height="628" rx="5" fill={`url(#${p}-pole)`} />
      <path d="M126.5,38 C118,48 116,58 126.5,66 C137,58 135,48 126.5,38 Z" fill={`url(#${p}-gold)`} />
      <ellipse cx="126.5" cy="70" rx="11" ry="5" fill={`url(#${p}-gold)`} />

      {/* The Bhagwa Dhwaj. */}
      <g style={{ filter: 'drop-shadow(0 18px 22px rgba(91,36,8,.22))' }}>
        <path d={FLAG_A} fill={`url(#${p}-cloth)`}>
          {!reduced && (
            <animate attributeName="d" values={`${FLAG_A};${FLAG_B};${FLAG_C};${FLAG_A}`} dur="5s" repeatCount="indefinite" calcMode="spline" keySplines={sweep} />
          )}
        </path>
        <path d={FLAG_A} fill={`url(#${p}-folds)`}>
          {!reduced && (
            <animate attributeName="d" values={`${FLAG_A};${FLAG_B};${FLAG_C};${FLAG_A}`} dur="5s" repeatCount="indefinite" calcMode="spline" keySplines={sweep} />
          )}
        </path>
      </g>
    </svg>
  )
}

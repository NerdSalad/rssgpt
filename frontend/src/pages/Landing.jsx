import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as api from '../api'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { prefersReducedMotion, useLoader } from '../components/sb'
import LandingLayout from '../layouts/LandingLayout.jsx'
import Header from '../components/landing/Header.jsx'
import Hero from '../components/landing/Hero.jsx'
import Bands from '../components/landing/Bands.jsx'
import Voices from '../components/landing/Voices.jsx'
import Statement from '../components/landing/Statement.jsx'
import HowItWorks from '../components/landing/HowItWorks.jsx'
import Issues from '../components/landing/Issues.jsx'
import Why from '../components/landing/Why.jsx'
import Team from '../components/landing/Team.jsx'
import Faq from '../components/landing/Faq.jsx'
import Closing from '../components/landing/Closing.jsx'
import LangPopup from '../components/landing/LangPopup.jsx'
import useAutoCarousel from '../components/landing/useAutoCarousel.js'
import { loadRoute } from '../utils/prefetch.js'
import './landing.css'

// One arrival animation per mount, even under StrictMode's double effects.
let introRunning = false
// The sunrise plays in full before the language is asked (SuryodayLoader rise).
const SUNRISE_MS = 2600

/**
 * Landing page (§4.1). Sections in the plan's order; voices come second.
 * Arriving here ends any session (the visitor logs in again from here). Then:
 * the saffron curtain plays the sunrise, the language pop-up opens over it,
 * and the curtain lifts onto the page only once a language is chosen.
 */
export default function Landing() {
  const { user, signOut } = useAuth()
  useAutoCarousel()
  const loader = useLoader()
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  const answered = useRef(null)
  // Leaving mid-intro (the back button) must not leave the curtain up.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      answered.current?.()
    }
  }, [])

  // Layout effect: the curtain is up before the first paint.
  useLayoutEffect(() => {
    // The page is lazy-loaded, so /auth/me may already be in flight or done:
    // a late answer is ignored once the token is gone (AuthContext).
    if (api.getToken() || user) signOut({ silent: true })
    if (introRunning) return
    introRunning = true
    loader
      .run({ variant: 'landing', timeout: false }, async () => {
        await new Promise((r) => setTimeout(r, prefersReducedMotion() ? 600 : SUNRISE_MS))
        if (!alive.current) return
        await new Promise((resolve) => {
          answered.current = resolve
          setAsking(true)
        })
      })
      .catch(() => {})
      .finally(() => {
        introRunning = false
        answered.current = null
      })
    // Once per arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Every "Start writing" on the page goes through the curtain, so the click is seen to work.
  // A click for a new tab (Ctrl, middle button) stays the browser's.
  const onStart = (e) => {
    const to = e.target.closest?.('a[href^="/start"]')?.getAttribute('href')
    if (!to || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    // Up long enough for its words to be read.
    const shown = new Promise((r) => setTimeout(r, prefersReducedMotion() ? 0 : 950))
    loader.run({ variant: 'page' }, () => Promise.all([loadRoute(to), shown])).then(() => navigate(to), () => {})
  }

  return (
    <LandingLayout>
      {/* overflow-x: clip (not hidden) so the rotated bands can't widen the page
          without breaking the sticky header and the sticky step cards. */}
      <div className="overflow-x-clip bg-paper text-[17px] text-ink" onClickCapture={onStart}>
        <Header />
        <main>
          <Hero />
          <Why />
          <Bands />
          <Voices />
          <Statement />
          <Issues />
          {/* The war room (landing/WarRoom.jsx) is off for now; it goes here, as <WarRoom />, when it returns. */}
          <HowItWorks />
          <Team />
          <Faq />
        </main>
        <Closing />
      </div>
      <LangPopup
        open={asking}
        onDone={() => {
          setAsking(false)
          answered.current?.()
        }}
      />
    </LandingLayout>
  )
}

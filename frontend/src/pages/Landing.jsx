import { useLayoutEffect, useState } from 'react'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { useLoader } from '../components/sb'
import LandingLayout from '../layouts/LandingLayout.jsx'
import Header from '../components/landing/Header.jsx'
import Hero from '../components/landing/Hero.jsx'
import Bands from '../components/landing/Bands.jsx'
import Voices from '../components/landing/Voices.jsx'
import Statement from '../components/landing/Statement.jsx'
import HowItWorks from '../components/landing/HowItWorks.jsx'
import TryIt from '../components/landing/TryIt.jsx'
import Issues from '../components/landing/Issues.jsx'
import Why from '../components/landing/Why.jsx'
import Faq from '../components/landing/Faq.jsx'
import Closing from '../components/landing/Closing.jsx'
import LangPopup from '../components/landing/LangPopup.jsx'
import './landing.css'

// One arrival animation per mount, even under StrictMode's double effects.
let introRunning = false

/**
 * Landing page (§4.1). Sections in the plan's order; voices come second.
 * Arriving here ends any session (the visitor logs in again from here), and
 * the saffron curtain plays the sunrise before the page shows.
 */
export default function Landing() {
  const { user, signOut } = useAuth()
  const loader = useLoader()
  const [introDone, setIntroDone] = useState(false)

  // Layout effect: the curtain is up before the first paint.
  useLayoutEffect(() => {
    // The page is lazy-loaded, so /auth/me may already be in flight or done:
    // a late answer is ignored once the token is gone (AuthContext).
    if (api.getToken() || user) signOut({ silent: true })
    if (introRunning) return
    introRunning = true
    loader
      .run({ variant: 'landing' }, () => {})
      .catch(() => {})
      .finally(() => {
        introRunning = false
        setIntroDone(true)
      })
    // Once per arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <LandingLayout>
      {/* overflow-x: clip (not hidden) so the rotated bands can't widen the page
          without breaking the sticky header and the sticky step cards. */}
      <div className="overflow-x-clip bg-paper text-[17px] text-ink">
        <Header />
        <main>
          <Hero />
          <Bands />
          <Voices />
          <Statement />
          <HowItWorks />
          <TryIt />
          <Issues />
          <Why />
          <Faq />
        </main>
        <Closing />
      </div>
      <LangPopup ready={introDone} />
    </LandingLayout>
  )
}

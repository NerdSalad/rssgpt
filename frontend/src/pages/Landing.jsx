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

/** Landing page (§4.1). Sections in the plan's order; voices come second. */
export default function Landing() {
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
      <LangPopup />
    </LandingLayout>
  )
}

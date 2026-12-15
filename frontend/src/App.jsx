import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useLoader } from './components/sb/TransitionLoader.jsx'
import { NotForGuest, RequireAuth, SchedulerOnly } from './auth/AuthContext.jsx'
import { useRouteSeo } from './utils/seo.js'

const Landing = lazy(() => import('./pages/Landing.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Signup = lazy(() => import('./pages/Signup.jsx'))
const Start = lazy(() => import('./pages/Start.jsx'))
const AppLayout = lazy(() => import('./layouts/AppLayout.jsx'))
const Write = lazy(() => import('./pages/Write.jsx'))
const Posts = lazy(() => import('./pages/Posts.jsx'))
const Topics = lazy(() => import('./pages/Topics.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const Analytics = lazy(() => import('./pages/Analytics.jsx'))
const Welcome = lazy(() => import('./pages/Welcome.jsx'))
const ScheduleHome = lazy(() => import('./pages/Schedule.jsx').then((m) => ({ default: m.ScheduleHome })))
const ScheduleSetup = lazy(() => import('./pages/Schedule.jsx').then((m) => ({ default: m.ScheduleSetup })))
const SchedulePay = lazy(() => import('./pages/Schedule.jsx').then((m) => ({ default: m.SchedulePay })))
const ScheduleDone = lazy(() => import('./pages/Schedule.jsx').then((m) => ({ default: m.ScheduleDone })))
const Donate = lazy(() => import('./pages/Donate.jsx'))
const Join = lazy(() => import('./pages/Join.jsx'))
const Contact = lazy(() => import('./pages/Contact.jsx'))
const SbKit = import.meta.env.DEV ? lazy(() => import('./pages/SbKit.jsx')) : null

// Old RSS-GPT services that were removed. Inbound links land on the home page.
const REMOVED = ['/radio', '/radio/*', '/chatbot', '/chatbot/*', '/chatboot', '/music', '/music/*', '/podcast', '/podcast/*', '/services', '/coming-soon']

// The app's own pages, where a slow load shows the 'page' curtain. Landing,
// log in and sign up keep their own entrance animations instead.
const CURTAIN_ROUTES = ['/topics', '/write', '/posts', '/settings', '/welcome', '/analytics', '/schedule']

/** Suspense fallback: holds the curtain while an app page's code loads. */
function RouteLoading() {
  const loader = useLoader()
  const { pathname } = useLocation()
  const covered = CURTAIN_ROUTES.some((p) => pathname.startsWith(p))
  useEffect(() => {
    if (!covered || !loader) return
    const release = loader.hold()
    return () => {
      release()
    }
  }, [covered, loader])
  return null
}

export default function App() {
  useRouteSeo()
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/start" element={<Start />} />
        <Route path="/donate" element={<Donate />} />
        <Route path="/join" element={<Join />} />
        <Route path="/contact" element={<Contact />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route path="/write" element={<Write />} />
          <Route path="/posts" element={<Posts />} />
          <Route path="/topics" element={<Topics />} />
          <Route path="/settings" element={<NotForGuest><Settings /></NotForGuest>} />
          <Route path="/analytics" element={<NotForGuest><Analytics /></NotForGuest>} />
          <Route path="/welcome" element={<NotForGuest><Welcome /></NotForGuest>} />
          <Route path="/schedule" element={<SchedulerOnly><ScheduleHome /></SchedulerOnly>} />
          <Route path="/schedule/setup" element={<SchedulerOnly><ScheduleSetup /></SchedulerOnly>} />
          <Route path="/schedule/pay" element={<SchedulerOnly><SchedulePay /></SchedulerOnly>} />
          <Route path="/schedule/done" element={<SchedulerOnly><ScheduleDone /></SchedulerOnly>} />
        </Route>
        {SbKit && <Route path="/sb-kit" element={<SbKit />} />}
        {REMOVED.map((p) => <Route key={p} path={p} element={<Navigate to="/" replace />} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

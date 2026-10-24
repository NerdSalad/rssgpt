import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { RequireAuth } from './auth/AuthContext.jsx'

const Landing = lazy(() => import('./pages/Landing.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Signup = lazy(() => import('./pages/Signup.jsx'))
const AppLayout = lazy(() => import('./layouts/AppLayout.jsx'))
const Write = lazy(() => import('./pages/Write.jsx'))
const Posts = lazy(() => import('./pages/Posts.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const Donate = lazy(() => import('./pages/Donate.jsx'))
const Join = lazy(() => import('./pages/Join.jsx'))
const SbKit = import.meta.env.DEV ? lazy(() => import('./pages/SbKit.jsx')) : null

// Old RSS-GPT services that were removed. Inbound links land on the home page.
const REMOVED = ['/radio', '/radio/*', '/chatbot', '/chatbot/*', '/chatboot', '/music', '/music/*', '/podcast', '/podcast/*', '/services', '/coming-soon']

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/donate" element={<Donate />} />
        <Route path="/join" element={<Join />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route path="/write" element={<Write />} />
          <Route path="/posts" element={<Posts />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        {SbKit && <Route path="/sb-kit" element={<SbKit />} />}
        {REMOVED.map((p) => <Route key={p} path={p} element={<Navigate to="/" replace />} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

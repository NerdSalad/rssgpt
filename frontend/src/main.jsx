import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './i18n'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './auth/AuthContext.jsx'
import { LoaderProvider } from './components/sb/TransitionLoader.jsx'
import PostHogPageviews from './observability/PostHogPageviews.jsx'
import { sendVisitBeacon } from './analytics/visitBeacon.js'
import RouteTracker from './analytics/RouteTracker.jsx'
import ConsentBanner from './analytics/ConsentBanner.jsx'

sendVisitBeacon()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <PostHogPageviews />
      <RouteTracker />
      <ConsentBanner />
      <LoaderProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LoaderProvider>
    </BrowserRouter>
  </StrictMode>,
)

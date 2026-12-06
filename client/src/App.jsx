// App shell: routes, signed-in user and smooth scrolling.
// Lenis smooths the scroll on public pages; GSAP ScrollTrigger reads it for the scroll animations.
// Dashboards use normal scrolling and their own layout (no top navigation).
// Every page except the home page is loaded only when it is opened, so the first visit stays fast.

import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AuthProvider } from './lib/auth.jsx'
import Nav from './components/Nav.jsx'
import Landing from './pages/Landing.jsx'
const TreksPage = lazy(() => import('./pages/TreksPage.jsx'))
const TrekDetailPage = lazy(() => import('./pages/TrekDetailPage.jsx'))
const PackagesPage = lazy(() => import('./pages/PackagesPage.jsx'))
const PackageDetailPage = lazy(() => import('./pages/PackageDetailPage.jsx'))
const HotelsPage = lazy(() => import('./pages/HotelsPage.jsx'))
const HotelDetailPage = lazy(() => import('./pages/HotelDetailPage.jsx'))
const PlanPage = lazy(() => import('./pages/PlanPage.jsx'))
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'))
const TrackPage = lazy(() => import('./pages/TrackPage.jsx'))
const PaymentPage = lazy(() => import('./pages/PaymentPage.jsx'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'))
const DashboardApp = lazy(() => import('./dashboard/DashboardApp.jsx'))

gsap.registerPlugin(ScrollTrigger)

// Phone address bars resize the screen while scrolling; ignoring that stops pinned sections from jumping
ScrollTrigger.config({ ignoreMobileResize: true })

function SmoothScroll() {
  const location = useLocation()
  const isDashboard = location.pathname.startsWith('/dashboard')

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion || isDashboard) {
      return
    }

    const lenis = new Lenis({ lerp: 0.085 })
    lenis.on('scroll', ScrollTrigger.update)

    function onTick(time) {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(onTick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(onTick)
      lenis.destroy()
    }
  }, [isDashboard])

  // New page: start at the top (unless jumping to a #section) and re-measure scroll animations
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0)
    }
    ScrollTrigger.refresh()
  }, [location.pathname, location.hash])

  return null
}

// Dashboards and the sign-in / registration pages have their own header
const PAGES_WITHOUT_NAV = ['/login', '/register']

function PublicNav() {
  const location = useLocation()
  if (location.pathname.startsWith('/dashboard') || PAGES_WITHOUT_NAV.includes(location.pathname)) {
    return null
  }
  return <Nav />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SmoothScroll />
        <PublicNav />
        <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/treks" element={<TreksPage />} />
          <Route path="/treks/:slug" element={<TrekDetailPage />} />
          <Route path="/packages" element={<PackagesPage />} />
          <Route path="/packages/:id" element={<PackageDetailPage />} />
          <Route path="/hotels" element={<HotelsPage />} />
          <Route path="/hotels/:id" element={<HotelDetailPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/track/:token" element={<TrackPage />} />
          <Route path="/payment/:result" element={<PaymentPage />} />
          <Route path="/dashboard/*" element={<DashboardApp />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}

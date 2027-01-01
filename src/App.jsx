import { Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import AuthForm from './components/AuthForm'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import MobileNav from './components/MobileNav'
import SiteFooter from './components/SiteFooter'
import Analytics from './components/Analytics'
import PageChange from './components/PageChange'
import { Pages, warmUp } from './lib/pages'
import { getNext } from './lib/authPath'
import { justConfirmed, linkFailed, needsSetup } from './lib/arrival'
import AnnouncementBar from './components/AnnouncementBar'
import LoadingScreen from './components/LoadingScreen'

// Home and the log in form come with the site. Every other page is downloaded
// when it's needed, or ahead of time once things are quiet (lib/pages.js).
const {
  Dashboard, SellerDashboard, Marketplace, ListingDetail, Purchases, CheckoutSuccess, FindOrder, CoachProfile, HandlePage,
  Coaches, ResetPassword, Admin, Terms, Privacy, Messages, Feed, RefundPolicy, AccountSettings, SportPage, BundleDetail, Requests, Saved, Welcome, Founding, About,
} = Pages

// Only the first page after the email counts. Going Home later is just Home.
let arriving = true
function Arrive({ to }) {
  useEffect(() => { arriving = false }, [])
  return <Navigate to={to} replace />
}

// Logging in goes back to the page they came from. Someone new, who turned on
// their account on another phone or computer, gets help setting up instead.
function AfterLogin() {
  const { profile, profileFresh } = useAuth()
  const next = getNext(null)
  if (next) return <Navigate to={next} replace />
  if (!profile && !profileFresh) return <LoadingScreen />
  return <Navigate to={needsSetup(profile) ? '/welcome' : '/dashboard'} replace />
}

function AppFooter() {
  const location = useLocation()
  if (location.pathname === '/') return null
  return <SiteFooter />
}

function App() {
  const { user, loading } = useAuth()
  const loggedIn = !!user
  useEffect(() => { if (!loading) warmUp(loggedIn) }, [loading, loggedIn])
  if (loading) return <LoadingScreen />

  return (
    <BrowserRouter>
      <Analytics />
      <PageChange />
      <AnnouncementBar />
      <main id="main" tabIndex={-1}>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={arriving && user && justConfirmed ? <Arrive to="/welcome" /> : arriving && linkFailed ? <Arrive to={user ? '/dashboard' : '/auth?link=old'} /> : <Home />} />
          <Route path="/auth" element={user ? <AfterLogin /> : <AuthForm />} />
          <Route path="/welcome" element={<ProtectedRoute freshProfile><Welcome /></ProtectedRoute>} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/founding" element={<Founding />} />
          <Route path="/about" element={<About />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refunds" element={<RefundPolicy />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/resources/:sport/:category?" element={<SportPage />} />
          <Route path="/requests/:id?" element={<Requests />} />
          <Route path="/bundle/:id" element={<BundleDetail />} />
          <Route path="/listing/:id" element={<ListingDetail />} />
          <Route path="/checkout-success" element={<CheckoutSuccess />} />
          <Route path="/find-order" element={<FindOrder />} />
          <Route path="/coach/:id" element={<CoachProfile />} />
          <Route path="/coaches" element={<Coaches />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/seller" element={<ProtectedRoute requiredRole="seller" freshProfile><SellerDashboard /></ProtectedRoute>} />
          <Route path="/purchases" element={<ProtectedRoute><Purchases /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute freshProfile><AccountSettings /></ProtectedRoute>} />
          <Route path="/saved" element={<ProtectedRoute><Saved /></ProtectedRoute>} />
          {/* A coach's own address. Every page above wins over it, and the
              database keeps those names from being picked. A new page needs
              its name added to handle_problem in Supabase too. */}
          <Route path="/:handle" element={<HandlePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      </main>
      <AppFooter />
      <MobileNav />
    </BrowserRouter>
  )
}

export default App
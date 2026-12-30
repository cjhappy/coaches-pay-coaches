import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import AuthForm from './components/AuthForm'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import MobileNav from './components/MobileNav'
import SiteFooter from './components/SiteFooter'
import Analytics from './components/Analytics'
import PageChange from './components/PageChange'
import { getNext } from './lib/authPath'
import AnnouncementBar from './components/AnnouncementBar'
import LoadingScreen from './components/LoadingScreen'

// Everything below Home/AuthForm is lazy-loaded — those two are the pages
// most people hit first (landing page, sign up/log in), so they stay in
// the main bundle for instant first paint. Splitting the rest cut the
// single ~580KB production chunk down significantly, which matters most
// on mobile where a chunk this size was flagged by the Vite build itself.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'))
const Marketplace = lazy(() => import('./pages/Marketplace'))
const ListingDetail = lazy(() => import('./pages/ListingDetail'))
const Purchases = lazy(() => import('./pages/Purchases'))
const CheckoutSuccess = lazy(() => import('./pages/CheckoutSuccess'))
const FindOrder = lazy(() => import('./pages/FindOrder'))
const CoachProfile = lazy(() => import('./pages/CoachProfile'))
const HandlePage = lazy(() => import('./pages/HandlePage'))
const Coaches = lazy(() => import('./pages/Coaches'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Admin = lazy(() => import('./pages/Admin'))
const Terms = lazy(() => import('./pages/Terms'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Messages = lazy(() => import('./pages/Messages'))
const Feed = lazy(() => import('./pages/Feed'))
const RefundPolicy = lazy(() => import('./pages/Refunds'))
const AccountSettings = lazy(() => import('./pages/AccountSettings'))
const SportPage = lazy(() => import('./pages/SportPage'))
const BundleDetail = lazy(() => import('./pages/BundleDetail'))
const Requests = lazy(() => import('./pages/Requests'))
const Saved = lazy(() => import('./pages/Saved'))

function AppFooter() {
  const location = useLocation()
  if (location.pathname === '/') return null
  return <SiteFooter />
}

function App() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />

  return (
    <BrowserRouter>
      <Analytics />
      <PageChange />
      <AnnouncementBar />
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={user ? <Navigate to={getNext()} replace /> : <AuthForm />} />
          <Route path="/reset-password" element={<ResetPassword />} />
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
          <Route path="/seller" element={<ProtectedRoute requiredRole="seller"><SellerDashboard /></ProtectedRoute>} />
          <Route path="/purchases" element={<ProtectedRoute><Purchases /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><AccountSettings /></ProtectedRoute>} />
          <Route path="/saved" element={<ProtectedRoute><Saved /></ProtectedRoute>} />
          {/* A coach's own address. Every page above wins over it, and the
              database keeps those names from being picked. A new page needs
              its name added to handle_problem in Supabase too. */}
          <Route path="/:handle" element={<HandlePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <AppFooter />
      <MobileNav />
    </BrowserRouter>
  )
}

export default App
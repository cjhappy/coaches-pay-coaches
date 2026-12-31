import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingScreen from './LoadingScreen'
import StartSelling from './StartSelling'
import { authPath } from '../lib/authPath'

export default function ProtectedRoute({ children, requiredRole, freshProfile }) {
  const { user, profile, loading, profileFresh } = useAuth()

  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to={authPath()} replace />

  // Pages with profile forms wait for the latest, so an old copy is never saved back
  if (freshProfile && !profileFresh) return <LoadingScreen />

  if (requiredRole === 'seller') {
    if (profile?.role !== 'seller' && profile?.role !== 'both') {
      // Right after logging in, the profile takes a moment to arrive
      return profile ? <StartSelling /> : <LoadingScreen />
    }
  }

  return children
}
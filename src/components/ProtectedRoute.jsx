import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingScreen from './LoadingScreen'
import StartSelling from './StartSelling'
import { authPath } from '../lib/authPath'

export default function ProtectedRoute({ children, requiredRole }) {
  const { user, profile, loading } = useAuth()

  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to={authPath()} replace />

  if (requiredRole === 'seller') {
    if (profile?.role !== 'seller' && profile?.role !== 'both') {
      // Right after logging in, the profile takes a moment to arrive
      return profile ? <StartSelling /> : <LoadingScreen />
    }
  }

  return children
}
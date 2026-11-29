import { Navigate } from 'react-router'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { useAuth } from './useAuth'

export function RootRedirect() {
  const { user, isInitializing } = useAuth()

  if (isInitializing) return <FullPageLoader />

  const destination = user
    ? user.role === 'admin'
      ? '/admin'
      : '/plan'
    : '/login'

  return <Navigate to={destination} replace />
}

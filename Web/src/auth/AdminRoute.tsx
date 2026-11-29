import { Navigate, Outlet } from 'react-router'
import { useAuth } from './useAuth'

export function AdminRoute() {
  const { user } = useAuth()

  if (user?.role !== 'admin') {
    return <Navigate to="/account" replace />
  }

  return <Outlet />
}

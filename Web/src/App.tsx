import { Navigate, Route, Routes } from 'react-router'
import { AdminRoute } from './auth/AdminRoute'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { RootRedirect } from './auth/RootRedirect'
import { AccountPage } from './pages/AccountPage'
import { AdminDashboardPage } from './pages/AdminDashboardPage'
import { CheckEmailPage } from './pages/CheckEmailPage'
import { ConfirmEmailPage } from './pages/ConfirmEmailPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { RoutePlannerPage } from './pages/RoutePlannerPage'
import { SecurityPage } from './pages/SecurityPage'
import { StatisticsPage } from './pages/StatisticsPage'
import { SocialPage } from './pages/SocialPage'
import { TerritoryPage } from './pages/TerritoryPage'
import './App.css'

function App() {
  return (
    <Routes>
      <Route index element={<RootRedirect />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="check-email" element={<CheckEmailPage />} />
      <Route path="confirm-email" element={<ConfirmEmailPage />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="plan" element={<RoutePlannerPage />} />
        <Route path="social" element={<SocialPage />} />
        <Route path="territory" element={<TerritoryPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="account/statistics" element={<StatisticsPage />} />
        <Route path="account/security" element={<SecurityPage />} />
        <Route element={<AdminRoute />}>
          <Route path="admin" element={<AdminDashboardPage />} />
        </Route>
      </Route>

      <Route path="404" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  )
}

export default App

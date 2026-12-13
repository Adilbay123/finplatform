import { useEffect, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { Layout } from './components/Layout';
import { AppLock } from './components/AppLock';
import { LanguageProvider } from './i18n';
import { Spinner } from './components/ui';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/auth/AuthPages';
import { Dashboard } from './pages/Dashboard';
import { TransactionDetailsPage, TransactionsPage } from './pages/Transactions';
import { ReportsPage, StatisticsPage } from './pages/Statistics';
import { NotificationsPage, ProfilePage, SecurityPage, SettingsPage } from './pages/Account';
import { ActivityLogsPage, AdminDashboard, RolesPage, SystemSettingsPage, UserDetailsPage, UsersPage } from './pages/admin/AdminPages';

function Protected({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { profile, loading } = useAuth();
  if (loading) return <div className="min-h-screen"><Spinner /></div>;
  if (!profile) return <Navigate to="/login" replace />;
  if (admin && profile.role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <div className="min-h-screen"><Spinner /></div>;
  return profile ? <Navigate to="/" replace /> : <>{children}</>;
}

/**
 * После перехода по ссылке из письма: восстановление пароля → экран нового пароля;
 * подтверждение email → Dashboard (или вход, если сессии нет); ошибка (otp_expired и др.) → вход с пояснением.
 */
function AuthCallbackRoute() {
  const navigate = useNavigate();
  const { callback, profile, loading } = useAuth();
  useEffect(() => {
    if (loading || !callback) return;
    if (callback.kind === 'recovery') navigate('/reset-password', { replace: true });
    else if (callback.kind === 'confirmed') navigate(profile ? '/' : '/login', { replace: true });
    else navigate('/login', { replace: true });
  }, [callback, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function App() {
  return (
    <LanguageProvider>
    <ToastProvider>
      <AuthProvider>
        <AppLock>
        <HashRouter>
          <AuthCallbackRoute />
          <Routes>
            <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
            <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route element={<Protected><Layout /></Protected>}>
              <Route index element={<Dashboard />} />
              <Route path="transactions" element={<TransactionsPage />} />
              <Route path="transactions/:id" element={<TransactionDetailsPage />} />
              <Route path="statistics" element={<StatisticsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="settings/security" element={<SecurityPage />} />
              <Route path="admin" element={<Protected admin><AdminDashboard /></Protected>} />
              <Route path="admin/users" element={<Protected admin><UsersPage /></Protected>} />
              <Route path="admin/users/:id" element={<Protected admin><UserDetailsPage /></Protected>} />
              <Route path="admin/roles" element={<Protected admin><RolesPage /></Protected>} />
              <Route path="admin/settings" element={<Protected admin><SystemSettingsPage /></Protected>} />
              <Route path="admin/logs" element={<Protected admin><ActivityLogsPage /></Protected>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
        </AppLock>
      </AuthProvider>
    </ToastProvider>
    </LanguageProvider>
  );
}

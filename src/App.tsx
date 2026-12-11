/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AnalyticsPage } from './features/analytics/AnalyticsPage';
import { AppointmentsPage } from './features/appointments/AppointmentsPage';
import { AuditLogsPage } from './features/audit/AuditLogsPage';
import { bootstrapAuthSession } from './features/auth/authApi';
import { AUTH_REQUIRED } from './features/auth/authStore';
import { LoginPage } from './features/auth/LoginPage';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import { RegisterClinicPage } from './features/auth/RegisterClinicPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { PatientDetailPage } from './features/patients/PatientDetailPage';
import { PatientsPage } from './features/patients/PatientsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { AppShell } from './shared/components/AppShell';
import { ErrorBoundary } from './shared/components/ErrorBoundary';
import { Skeleton } from './shared/components/Skeleton';
import { ToastViewport } from './shared/components/ToastViewport';

const AnatomyPage = lazy(() =>
  import('./features/anatomy/AnatomyPage').then((m) => ({ default: m.AnatomyPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function AuthenticatedRoutes() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/patients" element={<PatientsPage />} />
          <Route path="/patients/:patientId" element={<PatientDetailPage />} />
          <Route path="/appointments" element={<AppointmentsPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route
            path="/anatomy"
            element={
              <Suspense
                fallback={
                  <div className="space-y-4">
                    <Skeleton className="h-10 w-64" />
                    <Skeleton className="h-[560px] w-full rounded-xl" />
                  </div>
                }
              >
                <AnatomyPage />
              </Suspense>
            }
          />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  useEffect(() => {
    void bootstrapAuthSession();
  }, []);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <Routes>
              <Route
                path="/login"
                element={AUTH_REQUIRED ? <LoginPage /> : <Navigate to="/" replace />}
              />
              <Route
                path="/register-clinic"
                element={AUTH_REQUIRED ? <RegisterClinicPage /> : <Navigate to="/" replace />}
              />
              <Route path="/*" element={<AuthenticatedRoutes />} />
            </Routes>
            <ToastViewport />
          </BrowserRouter>
        </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

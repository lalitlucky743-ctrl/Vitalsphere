import { lazy, Suspense, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, AlertCircle } from 'lucide-react';
import { z } from 'zod';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { ApiError } from '../../shared/lib/apiClient';
import { checkApiHealth, login } from './authApi';
import { useAuthStore } from './authStore';

const AuthHero3D = lazy(() =>
  import('./AuthHero3D').then((m) => ({ default: m.AuthHero3D }))
);

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid work email address.'),
  password: z.string().min(1, 'Password is required.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const backendReachable = useAuthStore((s) => s.backendReachable);
  const user = useAuthStore((s) => s.user);

  const [serverError, setServerError] = useState<string | null>(null);
  const [healthChecked, setHealthChecked] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  useEffect(() => {
    if (user) {
      navigate(from, { replace: true });
    }
  }, [user, from, navigate]);

  useEffect(() => {
    void checkApiHealth()
      .catch(() => {
        // Handled cleanly via authStore.backendReachable
      })
      .finally(() => setHealthChecked(true));
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50 dark:bg-[#070B14]">
      <section className="hidden lg:flex relative overflow-hidden flex-col justify-between p-12 border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0A0F1D]">
        <Suspense fallback={null}>
          <AuthHero3D />
        </Suspense>
        <div className="relative z-10 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center text-sm font-bold">
            V
          </div>
          <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
            VitalSphere 3D
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
            Multi-tenant clinical workspace built for precision and speed.
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Manage clinic patients, role-gated staff access, and audit-trailed clinical
            workflows inside an isolated tenant environment.
          </p>
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
              <span>In-memory access tokens paired with HttpOnly refresh cookies</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
              <span>Clinic-scoped data isolation and role-based access control</span>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500 dark:text-slate-500">
          Interactive 3D anatomy & population analytics are educational/statistical only and non-diagnostic.
        </p>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-8">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Sign in to your clinic
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Use your clinic staff credentials to continue.
            </p>
          </div>

          {sessionExpired && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>Your session expired. Sign in again to resume working.</span>
            </div>
          )}

          {healthChecked && !backendReachable && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Backend API at <code className="font-mono">/api/v1</code> is not reachable
                in this environment. Start the FastAPI server or Docker Compose stack to
                authenticate.
              </span>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Work Email"
              type="email"
              autoComplete="email"
              placeholder="doctor@clinic.org"
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password')}
            />

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Sign in
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-4">
            <span>New clinic onboarding?</span>
            <Link
              to="/register-clinic"
              className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              Register a clinic
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

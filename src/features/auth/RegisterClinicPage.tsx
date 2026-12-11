import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { ApiError } from '../../shared/lib/apiClient';
import { registerClinic } from './authApi';

const registerSchema = z.object({
  clinic_name: z.string().trim().min(2, 'Clinic name must be at least 2 characters.').max(160),
  admin_name: z.string().trim().min(2, 'Administrator name must be at least 2 characters.').max(140),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[a-z]/, 'Include at least one lowercase letter.')
    .regex(/[0-9]/, 'Include at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterClinicPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      clinic_name: '',
      admin_name: '',
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerClinic(values);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Registration failed. Please verify the API server is running.');
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#070B14]">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-8">
        <div>
          <p className="text-xs font-medium text-blue-600 dark:text-cyan-400">
            VitalSphere 3D
          </p>
          <h1 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
            Register a new clinic
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Creates an isolated clinic tenant and your initial administrator account.
          </p>
        </div>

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
            label="Clinic Name"
            placeholder="Northside Medical Center"
            error={errors.clinic_name?.message}
            {...register('clinic_name')}
          />

          <Input
            label="Administrator Name"
            placeholder="Dr. Maya Lin"
            error={errors.admin_name?.message}
            {...register('admin_name')}
          />

          <Input
            label="Administrator Email"
            type="email"
            autoComplete="email"
            placeholder="admin@northside.org"
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="Min 10 chars, upper, lower, number, symbol"
            hint="Use at least 10 characters with uppercase, lowercase, number, and symbol."
            error={errors.password?.message}
            {...register('password')}
          />

          <Button type="submit" className="w-full" loading={isSubmitting}>
            Create clinic workspace
          </Button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-4">
          <span>Already registered?</span>
          <Link
            to="/login"
            className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
          >
            Sign in instead
          </Link>
        </div>
      </div>
    </div>
  );
}

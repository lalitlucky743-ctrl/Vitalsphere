import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, UserPlus } from 'lucide-react';
import { z } from 'zod';
import { checkApiHealth } from '../auth/authApi';
import { AUTH_REQUIRED, useAuthStore } from '../auth/authStore';
import { RoleGuard } from '../auth/ProtectedRoute';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { Modal } from '../../shared/components/Modal';
import { Select } from '../../shared/components/Select';
import { Table, type TableColumn } from '../../shared/components/Table';
import { ApiError } from '../../shared/lib/apiClient';
import { useUiStore } from '../../shared/stores/uiStore';
import type { ClinicUser, UserRole } from '../../shared/types/api';
import { createClinicUser, listClinicUsers, updateClinicUser } from './usersApi';

const createStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(140),
  email: z.string().trim().email('Valid email required.'),
  role: z.enum(['admin', 'doctor', 'nurse']),
  password: z
    .string()
    .min(10, 'Min 10 characters required.')
    .regex(/[A-Z]/, 'Include uppercase letter.')
    .regex(/[a-z]/, 'Include lowercase letter.')
    .regex(/[0-9]/, 'Include a number.')
    .regex(/[^A-Za-z0-9]/, 'Include a special character.'),
});

type CreateStaffForm = z.infer<typeof createStaffSchema>;

export function SettingsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const addToast = useUiStore((s) => s.addToast);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const healthQuery = useQuery({
    queryKey: ['api-health'],
    queryFn: checkApiHealth,
  });

  const usersQuery = useQuery({
    queryKey: ['clinic-users'],
    queryFn: () => listClinicUsers(1, 50),
    enabled: user?.role === 'admin',
  });

  const createMutation = useMutation({
    mutationFn: createClinicUser,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['clinic-users'] });
      addToast({ variant: 'success', title: `Added ${created.name} (${created.role})` });
      setInviteOpen(false);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Unable to add staff member.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, role, is_active }: { id: string; role?: UserRole; is_active?: boolean }) =>
      updateClinicUser(id, { role, is_active }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clinic-users'] });
      addToast({ variant: 'success', title: 'Staff permissions updated' });
    },
    onError: (err) => {
      addToast({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateStaffForm>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: { name: '', email: '', role: 'doctor', password: '' },
  });

  const staffColumns: TableColumn<ClinicUser>[] = [
    {
      key: 'name',
      header: 'Staff Member',
      render: (u) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">{u.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => (
        <select
          aria-label={`Role for ${u.name}`}
          value={u.role}
          disabled={u.id === user?.id || updateMutation.isPending}
          onChange={(e) =>
            updateMutation.mutate({ id: u.id, role: e.target.value as UserRole })
          }
          className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B111E] px-2 text-xs"
        >
          <option value="admin">admin</option>
          <option value="doctor">doctor</option>
          <option value="nurse">nurse</option>
        </select>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <Badge tone={u.is_active ? 'success' : 'neutral'}>
          {u.is_active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'toggle',
      header: 'Access',
      align: 'right',
      render: (u) => (
        <Button
          size="sm"
          variant="secondary"
          disabled={u.id === user?.id || updateMutation.isPending}
          onClick={() =>
            updateMutation.mutate({ id: u.id, is_active: !u.is_active })
          }
        >
          {u.is_active ? 'Deactivate' : 'Activate'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Clinic Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Profile details, appearance preferences, API connectivity, and staff permissions.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Profile & Clinic
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Signed-in User</dt>
              <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                {user?.name} ({user?.email})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Role</dt>
              <dd className="mt-0.5 capitalize text-slate-900 dark:text-slate-100">
                {user?.role}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Clinic Tenant</dt>
              <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
                {user?.clinic?.name ?? '—'}
              </dd>
            </div>
          </dl>
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Authentication Gate
            </span>
            <Badge tone={AUTH_REQUIRED ? 'info' : 'neutral'}>
              {AUTH_REQUIRED ? 'Enforced' : 'Open workspace (disabled)'}
            </Badge>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Appearance
            </h2>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-1 bg-slate-50 dark:bg-[#090E1A]">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  theme === 'dark'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Dark (Midnight)
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Light
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                API Connection Status
              </h2>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                loading={healthQuery.isFetching}
                onClick={() => void healthQuery.refetch()}
              >
                Check
              </Button>
            </div>

            {healthQuery.isSuccess ? (
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-slate-600 dark:text-slate-300">
                  {healthQuery.data.status === 'demo'
                    ? 'In-Memory Demo Dataset (FastAPI/DB preserved)'
                    : `FastAPI (${healthQuery.data.status}) · Database (${healthQuery.data.database})`}
                </span>
                <Badge tone={healthQuery.data.status === 'demo' ? 'info' : 'success'}>
                  {healthQuery.data.status === 'demo' ? 'Demo Active' : 'Connected'}
                </Badge>
              </div>
            ) : (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  FastAPI backend not reachable
                </span>
                <Badge tone="warning">Offline</Badge>
              </div>
            )}
          </div>
        </section>
      </div>

      <RoleGuard
        allowedRoles={['admin']}
        fallback={
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 text-sm text-slate-500 dark:text-slate-400">
            Staff management is restricted to clinic administrators.
          </div>
        }
      >
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Clinic Staff Management
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create doctor and nurse accounts scoped to your clinic.
              </p>
            </div>
            <Button
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => {
                setFormError(null);
                reset();
                setInviteOpen(true);
              }}
            >
              Add staff member
            </Button>
          </div>

          <Table
            columns={staffColumns}
            rows={usersQuery.data?.items ?? []}
            rowKey={(u) => u.id}
            isLoading={usersQuery.isLoading}
          />
        </section>
      </RoleGuard>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Add Clinic Staff Member"
        description="Accounts are isolated to your clinic and use Argon2 password hashing."
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-staff-form" loading={isSubmitting}>
              Create account
            </Button>
          </>
        }
      >
        <form
          id="add-staff-form"
          onSubmit={handleSubmit(async (values) => {
            setFormError(null);
            await createMutation.mutateAsync(values);
          })}
          className="space-y-4"
          noValidate
        >
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200"
            >
              {formError}
            </div>
          )}
          <Input label="Full Name" error={errors.name?.message} {...register('name')} />
          <Input
            label="Work Email"
            type="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Select
            label="Role"
            error={errors.role?.message}
            options={[
              { value: 'doctor', label: 'Doctor' },
              { value: 'nurse', label: 'Nurse / Receptionist' },
              { value: 'admin', label: 'Clinic Admin' },
            ]}
            {...register('role')}
          />
          <Input
            label="Temporary Password"
            type="password"
            error={errors.password?.message}
            hint="Min 10 chars with uppercase, lowercase, number, and symbol."
            {...register('password')}
          />
        </form>
      </Modal>
    </div>
  );
}

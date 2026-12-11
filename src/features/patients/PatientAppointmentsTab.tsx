import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import { listAppointments, updateAppointment } from '../appointments/appointmentsApi';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Skeleton } from '../../shared/components/Skeleton';
import { ApiError } from '../../shared/lib/apiClient';
import { useUiStore } from '../../shared/stores/uiStore';
import type { AppointmentStatus } from '../../shared/types/api';

const STATUS_TONE: Record<AppointmentStatus, 'info' | 'success' | 'neutral'> = {
  scheduled: 'info',
  completed: 'success',
  cancelled: 'neutral',
};

export function PatientAppointmentsTab({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['appointments', 'patient', patientId],
    queryFn: () => listAppointments({ patient_id: patientId, page: 1, page_size: 50 }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) =>
      updateAppointment(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      addToast({ variant: 'success', title: 'Appointment status updated' });
    },
    onError: (err) => {
      addToast({
        variant: 'error',
        title: 'Status update failed',
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Patient Appointments
        </h2>
        <Link to={`/appointments?patientId=${encodeURIComponent(patientId)}`}>
          <Button size="sm" leftIcon={<Calendar className="h-3.5 w-3.5" />}>
            Schedule in calendar
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-5 w-5" />}
          title="No appointments scheduled"
          description="Schedule a visit for this patient from the clinic calendar."
          action={
            <Link to={`/appointments?patientId=${encodeURIComponent(patientId)}`}>
              <Button size="sm">Open calendar</Button>
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322]">
          {items.map((appt) => (
            <div
              key={appt.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Badge tone={STATUS_TONE[appt.status]} className="capitalize">
                    {appt.status}
                  </Badge>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {appt.reason}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {new Date(appt.start_time).toLocaleString()} –{' '}
                    {new Date(appt.end_time).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>{' '}
                  · {appt.doctor_name}
                </p>
              </div>

              {appt.status === 'scheduled' && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      statusMutation.mutate({ id: appt.id, status: 'completed' })
                    }
                  >
                    Mark completed
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      statusMutation.mutate({ id: appt.id, status: 'cancelled' })
                    }
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

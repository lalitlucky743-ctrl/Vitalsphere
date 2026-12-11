import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { useUiStore } from '../../shared/stores/uiStore';
import type {
  Appointment,
  AppointmentCreateInput,
  AppointmentStatus,
  AppointmentUpdateInput,
} from '../../shared/types/api';
import { AppointmentFormDrawer } from './AppointmentFormDrawer';
import {
  createAppointment,
  deleteAppointment,
  listAppointments,
  listClinicDoctors,
  updateAppointment,
} from './appointmentsApi';

type CalendarView = 'month' | 'week' | 'day';

const STATUS_TONE: Record<AppointmentStatus, 'info' | 'success' | 'neutral'> = {
  scheduled: 'info',
  completed: 'success',
  cancelled: 'neutral',
};

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function toYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AppointmentsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialPatientId = searchParams.get('patientId') || undefined;

  const userRole = useAuthStore((s) => s.user?.role);
  const canDelete = userRole === 'admin' || userRole === 'doctor';
  const addToast = useUiStore((s) => s.addToast);

  const [view, setView] = useState<CalendarView>('week');
  const [cursorDate, setCursorDate] = useState<Date>(() => startOfDay(new Date()));
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | AppointmentStatus>('');

  const [drawerOpen, setDrawerOpen] = useState(Boolean(initialPatientId));
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [defaultDate, setDefaultDate] = useState<string | undefined>(undefined);

  const { rangeStart, rangeEnd, calendarDays } = useMemo(() => {
    if (view === 'day') {
      const start = startOfDay(cursorDate);
      const end = addDays(start, 1);
      return { rangeStart: start, rangeEnd: end, calendarDays: [start] };
    }
    if (view === 'week') {
      const dayOfWeek = cursorDate.getDay();
      const start = addDays(startOfDay(cursorDate), -dayOfWeek);
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
      return { rangeStart: start, rangeEnd: addDays(start, 7), calendarDays: days };
    }
    const monthStart = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const gridStart = addDays(monthStart, -monthStart.getDay());
    const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
    return { rangeStart: gridStart, rangeEnd: addDays(gridStart, 42), calendarDays: days };
  }, [view, cursorDate]);

  const doctorsQuery = useQuery({
    queryKey: ['appointment-doctors'],
    queryFn: listClinicDoctors,
  });

  const apptsQuery = useQuery({
    queryKey: [
      'appointments',
      rangeStart.toISOString(),
      rangeEnd.toISOString(),
      doctorFilter,
      statusFilter,
    ],
    queryFn: () =>
      listAppointments({
        start_from: rangeStart.toISOString(),
        end_to: rangeEnd.toISOString(),
        doctor_id: doctorFilter || undefined,
        status: statusFilter || undefined,
        page: 1,
        page_size: 200,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: AppointmentCreateInput) => createAppointment(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      addToast({ variant: 'success', title: 'Appointment scheduled' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AppointmentUpdateInput }) =>
      updateAppointment(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      addToast({ variant: 'success', title: 'Appointment updated' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAppointment(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      addToast({ variant: 'info', title: 'Appointment deleted' });
    },
  });

  const appointmentsByDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const appt of apptsQuery.data?.items ?? []) {
      const key = toYmd(new Date(appt.start_time));
      const existing = map.get(key) ?? [];
      existing.push(appt);
      map.set(key, existing);
    }
    return map;
  }, [apptsQuery.data]);

  const navigateRange = (dir: -1 | 1) => {
    if (view === 'day') setCursorDate((d) => addDays(d, dir));
    else if (view === 'week') setCursorDate((d) => addDays(d, dir * 7));
    else setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() + dir, 1));
  };

  const rangeLabel = useMemo(() => {
    if (view === 'day') {
      return cursorDate.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (view === 'week') {
      const end = addDays(rangeEnd, -1);
      return `${rangeStart.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })} – ${end.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })}`;
    }
    return cursorDate.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
  }, [view, cursorDate, rangeStart, rangeEnd]);

  const todayYmd = toYmd(new Date());

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Appointments Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Schedule and manage clinic visits with automatic overlap detection.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setSelectedAppt(null);
            setDefaultDate(toYmd(cursorDate));
            setDrawerOpen(true);
          }}
        >
          New appointment
        </Button>
      </div>

      {/* Controls bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 p-1 bg-slate-100/70 dark:bg-[#090E1A]">
            {(['month', 'week', 'day'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                  view === mode
                    ? 'bg-white dark:bg-[#11192B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 ml-1">
            <Button
              size="sm"
              variant="secondary"
              aria-label="Previous range"
              onClick={() => navigateRange(-1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setCursorDate(startOfDay(new Date()))}
            >
              Today
            </Button>
            <Button
              size="sm"
              variant="secondary"
              aria-label="Next range"
              onClick={() => navigateRange(1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <span className="ml-2 text-sm font-semibold text-slate-900 dark:text-white">
            {rangeLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:w-auto">
          <Select
            aria-label="Filter by doctor"
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            options={[
              { value: '', label: 'All doctors' },
              ...(doctorsQuery.data ?? []).map((d) => ({ value: d.id, label: d.name })),
            ]}
          />
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | AppointmentStatus)}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
      </div>

      {apptsQuery.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : view === 'day' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
          {(() => {
            const list = appointmentsByDay.get(toYmd(cursorDate)) ?? [];
            if (list.length === 0) {
              return (
                <EmptyState
                  icon={<CalendarIcon className="h-5 w-5" />}
                  title="No appointments on this day"
                  description="Schedule a visit for this date using the button below."
                  action={
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedAppt(null);
                        setDefaultDate(toYmd(cursorDate));
                        setDrawerOpen(true);
                      }}
                    >
                      Schedule visit
                    </Button>
                  }
                />
              );
            }
            return (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {list.map((appt) => (
                  <button
                    key={appt.id}
                    type="button"
                    onClick={() => {
                      setSelectedAppt(appt);
                      setDrawerOpen(true);
                    }}
                    className="w-full text-left py-3.5 px-3 rounded-lg hover:bg-slate-50 dark:hover:bg-[#131C31] flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <Badge tone={STATUS_TONE[appt.status]} className="capitalize">
                          {appt.status}
                        </Badge>
                        <span className="font-medium text-sm text-slate-900 dark:text-white">
                          {appt.patient_code} · {appt.patient_name}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {appt.reason} · {appt.doctor_name}
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {new Date(appt.start_time).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      –{' '}
                      {new Date(appt.end_time).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </button>
                ))}
              </div>
            );
          })()}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[760px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A0F1D]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div
                  key={day}
                  className="px-3 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800">
              {calendarDays.map((day) => {
                const ymd = toYmd(day);
                const dayAppts = appointmentsByDay.get(ymd) ?? [];
                const isToday = ymd === todayYmd;
                const inMonth = day.getMonth() === cursorDate.getMonth();

                return (
                  <div
                    key={ymd}
                    className={`min-h-[120px] p-2.5 space-y-1.5 ${
                      view === 'month' && !inMonth
                        ? 'bg-slate-50/70 dark:bg-[#090D18] opacity-60'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setCursorDate(day);
                          setView('day');
                        }}
                        className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded cursor-pointer ${
                          isToday
                            ? 'bg-blue-600 text-white font-semibold'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {day.getDate()}
                      </button>
                      <button
                        type="button"
                        aria-label={`Schedule on ${ymd}`}
                        onClick={() => {
                          setSelectedAppt(null);
                          setDefaultDate(ymd);
                          setDrawerOpen(true);
                        }}
                        className="text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 p-0.5 rounded cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      {dayAppts.slice(0, 3).map((appt) => (
                        <button
                          key={appt.id}
                          type="button"
                          onClick={() => {
                            setSelectedAppt(appt);
                            setDrawerOpen(true);
                          }}
                          className="w-full text-left rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#11192B] hover:border-blue-500/60 px-2 py-1 text-[11px] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-1 font-mono tabular-nums text-blue-600 dark:text-cyan-400">
                            <span>
                              {new Date(appt.start_time).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <span className="capitalize text-[10px] text-slate-400">
                              {appt.status}
                            </span>
                          </div>
                          <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {appt.patient_name}
                          </p>
                        </button>
                      ))}
                      {dayAppts.length > 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCursorDate(day);
                            setView('day');
                          }}
                          className="text-[11px] font-medium text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                        >
                          +{dayAppts.length - 3} more
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <AppointmentFormDrawer
        open={drawerOpen}
        appointment={selectedAppt}
        defaultDate={defaultDate}
        defaultPatientId={initialPatientId}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedAppt(null);
        }}
        onCreate={async (payload) => {
          await createMutation.mutateAsync(payload);
        }}
        onUpdate={async (id, payload) => {
          await updateMutation.mutateAsync({ id, payload });
        }}
        onDelete={
          canDelete
            ? async (id) => {
                await deleteMutation.mutateAsync(id);
              }
            : undefined
        }
      />
    </div>
  );
}

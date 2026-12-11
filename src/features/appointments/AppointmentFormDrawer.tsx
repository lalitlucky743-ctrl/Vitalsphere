import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { listPatients } from '../patients/patientsApi';
import { listClinicDoctors } from './appointmentsApi';
import { Button } from '../../shared/components/Button';
import { Drawer } from '../../shared/components/Drawer';
import { Input } from '../../shared/components/Input';
import { Select } from '../../shared/components/Select';
import { ApiError } from '../../shared/lib/apiClient';
import type {
  Appointment,
  AppointmentCreateInput,
  AppointmentUpdateInput,
} from '../../shared/types/api';

const appointmentSchema = z
  .object({
    patient_id: z.string().min(1, 'Select a patient.'),
    doctor_id: z.string().min(1, 'Select a doctor.'),
    date: z.string().min(1, 'Select a date.'),
    start_hhmm: z.string().min(1, 'Start time is required.'),
    end_hhmm: z.string().min(1, 'End time is required.'),
    status: z.enum(['scheduled', 'completed', 'cancelled']),
    reason: z.string().trim().min(2, 'Enter visit reason (min 2 chars).').max(300),
    notes: z.string().trim().max(2000).optional(),
  })
  .superRefine((vals, ctx) => {
    if (vals.start_hhmm && vals.end_hhmm && vals.end_hhmm <= vals.start_hhmm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['end_hhmm'],
        message: 'End time must be after start time.',
      });
    }
  });

type AppointmentFormValues = z.infer<typeof appointmentSchema>;

function toLocalDateStr(iso: string): string {
  const d = new Date(iso);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toLocalTimeStr(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export interface AppointmentFormDrawerProps {
  open: boolean;
  appointment: Appointment | null;
  defaultDate?: string;
  defaultPatientId?: string;
  onClose: () => void;
  onCreate: (payload: AppointmentCreateInput) => Promise<void>;
  onUpdate: (id: string, payload: AppointmentUpdateInput) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function AppointmentFormDrawer({
  open,
  appointment,
  defaultDate,
  defaultPatientId,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: AppointmentFormDrawerProps) {
  const isEditing = Boolean(appointment);
  const [serverError, setServerError] = useState<string | null>(null);

  const doctorsQuery = useQuery({
    queryKey: ['appointment-doctors'],
    queryFn: listClinicDoctors,
    enabled: open,
  });

  const patientsQuery = useQuery({
    queryKey: ['patients', 'appointment-select'],
    queryFn: () => listPatients({ page: 1, page_size: 100, sort_by: 'name', sort_dir: 'asc' }),
    enabled: open && !isEditing,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    const todayStr = defaultDate || toLocalDateStr(new Date().toISOString());

    if (appointment) {
      reset({
        patient_id: appointment.patient_id,
        doctor_id: appointment.doctor_id,
        date: toLocalDateStr(appointment.start_time),
        start_hhmm: toLocalTimeStr(appointment.start_time),
        end_hhmm: toLocalTimeStr(appointment.end_time),
        status: appointment.status,
        reason: appointment.reason,
        notes: appointment.notes ?? '',
      });
    } else {
      reset({
        patient_id: defaultPatientId || patientsQuery.data?.items[0]?.id || '',
        doctor_id: doctorsQuery.data?.[0]?.id || '',
        date: todayStr,
        start_hhmm: '09:00',
        end_hhmm: '09:30',
        status: 'scheduled',
        reason: '',
        notes: '',
      });
    }
  }, [
    open,
    appointment,
    defaultDate,
    defaultPatientId,
    doctorsQuery.data,
    patientsQuery.data,
    reset,
  ]);

  const onSubmit = async (values: AppointmentFormValues) => {
    setServerError(null);
    const startIso = new Date(`${values.date}T${values.start_hhmm}:00`).toISOString();
    const endIso = new Date(`${values.date}T${values.end_hhmm}:00`).toISOString();

    try {
      if (isEditing && appointment) {
        await onUpdate(appointment.id, {
          doctor_id: values.doctor_id,
          start_time: startIso,
          end_time: endIso,
          status: values.status,
          reason: values.reason.trim(),
          notes: values.notes?.trim() || null,
        });
      } else {
        await onCreate({
          patient_id: values.patient_id,
          doctor_id: values.doctor_id,
          start_time: startIso,
          end_time: endIso,
          reason: values.reason.trim(),
          notes: values.notes?.trim() || null,
        });
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to save appointment.');
      }
    }
  };

  const doctors = doctorsQuery.data ?? [];
  const patients = patientsQuery.data?.items ?? [];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEditing ? 'Reschedule / Manage Appointment' : 'Schedule Appointment'}
      subtitle={
        isEditing && appointment
          ? `${appointment.patient_code} · ${appointment.patient_name}`
          : 'Automatic doctor overlap conflict detection enabled'
      }
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <div>
            {isEditing && appointment && onDelete && (
              <Button
                variant="danger"
                onClick={async () => {
                  try {
                    await onDelete(appointment.id);
                    onClose();
                  } catch (err) {
                    setServerError(
                      err instanceof ApiError ? err.message : 'Unable to delete.'
                    );
                  }
                }}
              >
                Delete
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form="appointment-form" loading={isSubmitting}>
              {isEditing ? 'Save changes' : 'Schedule visit'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="appointment-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200"
          >
            {serverError}
          </div>
        )}

        {!isEditing && (
          <Select
            label="Patient"
            error={errors.patient_id?.message}
            options={
              patients.length > 0
                ? patients.map((p) => ({
                    value: p.id,
                    label: `${p.code} · ${p.name}`,
                  }))
                : [{ value: '', label: 'No active patients found' }]
            }
            {...register('patient_id')}
          />
        )}

        <Select
          label="Doctor"
          error={errors.doctor_id?.message}
          options={
            doctors.length > 0
              ? doctors.map((d) => ({
                  value: d.id,
                  label: `${d.name} (${d.role})`,
                }))
              : [{ value: '', label: 'No active doctors found' }]
          }
          {...register('doctor_id')}
        />

        <div className="grid sm:grid-cols-3 gap-3">
          <Input
            label="Date"
            type="date"
            error={errors.date?.message}
            {...register('date')}
          />
          <Input
            label="Start Time"
            type="time"
            error={errors.start_hhmm?.message}
            {...register('start_hhmm')}
          />
          <Input
            label="End Time"
            type="time"
            error={errors.end_hhmm?.message}
            {...register('end_hhmm')}
          />
        </div>

        {isEditing && (
          <Select
            label="Status"
            error={errors.status?.message}
            options={[
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
            {...register('status')}
          />
        )}

        <Input
          label="Reason for Visit"
          placeholder="Annual checkup, follow-up consultation..."
          error={errors.reason?.message}
          {...register('reason')}
        />

        <div className="space-y-1.5">
          <label
            htmlFor="appt-notes"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Notes (optional)
          </label>
          <textarea
            id="appt-notes"
            rows={3}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0B111E] p-3 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            placeholder="Preparation instructions or intake notes..."
            {...register('notes')}
          />
        </div>
      </form>
    </Drawer>
  );
}

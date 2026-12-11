import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Plus } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { z } from 'zod';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Input } from '../../shared/components/Input';
import { Modal } from '../../shared/components/Modal';
import { Skeleton } from '../../shared/components/Skeleton';
import { Table, type TableColumn } from '../../shared/components/Table';
import { ApiError } from '../../shared/lib/apiClient';
import { useUiStore } from '../../shared/stores/uiStore';
import type { VitalCreateInput, VitalReading } from '../../shared/types/api';
import { createPatientVital, listPatientVitals } from './clinicalApi';

const optionalInt = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .optional()
    .refine((v) => {
      if (!v) return true;
      const n = Number(v);
      return Number.isInteger(n) && n >= min && n <= max;
    }, `${label} must be a whole number between ${min} and ${max}.`);

const optionalFloat = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .optional()
    .refine((v) => {
      if (!v) return true;
      const n = Number(v);
      return !Number.isNaN(n) && n >= min && n <= max;
    }, `${label} must be between ${min} and ${max}.`);

const vitalSchema = z
  .object({
    systolic: optionalInt(40, 300, 'Systolic BP'),
    diastolic: optionalInt(20, 200, 'Diastolic BP'),
    heart_rate: optionalInt(20, 260, 'Heart rate'),
    cholesterol: optionalFloat(1, 1000, 'Cholesterol'),
    blood_sugar: optionalFloat(1, 1500, 'Blood sugar'),
    weight_kg: optionalFloat(0.6, 500, 'Weight'),
  })
  .superRefine((vals, ctx) => {
    const anyProvided = Object.values(vals).some((v) => Boolean(v?.trim()));
    if (!anyProvided) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['systolic'],
        message: 'Enter at least one vital measurement.',
      });
    }
    const hasSys = Boolean(vals.systolic?.trim());
    const hasDia = Boolean(vals.diastolic?.trim());
    if (hasSys !== hasDia) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasSys ? 'diastolic' : 'systolic'],
        message: 'Provide both systolic and diastolic readings.',
      });
    }
    if (hasSys && hasDia && Number(vals.systolic) <= Number(vals.diastolic)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['systolic'],
        message: 'Systolic BP must exceed diastolic BP.',
      });
    }
  });

type VitalFormValues = z.infer<typeof vitalSchema>;

export function PatientVitalsTab({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: vitals = [], isLoading } = useQuery({
    queryKey: ['patient-vitals', patientId],
    queryFn: () => listPatientVitals(patientId),
  });

  const createMutation = useMutation({
    mutationFn: (payload: VitalCreateInput) => createPatientVital(patientId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['patient-vitals', patientId] });
      addToast({ variant: 'success', title: 'Vitals reading recorded' });
      setModalOpen(false);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save reading.');
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VitalFormValues>({
    resolver: zodResolver(vitalSchema),
    defaultValues: {
      systolic: '',
      diastolic: '',
      heart_rate: '',
      cholesterol: '',
      blood_sugar: '',
      weight_kg: '',
    },
  });

  const chartData = useMemo(
    () =>
      vitals.map((v) => ({
        date: new Date(v.recorded_at).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        systolic: v.systolic,
        diastolic: v.diastolic,
        heart_rate: v.heart_rate,
        blood_sugar: v.blood_sugar,
        cholesterol: v.cholesterol,
        weight_kg: v.weight_kg,
      })),
    [vitals]
  );

  const latest = vitals.length > 0 ? vitals[vitals.length - 1] : null;

  const columns: TableColumn<VitalReading>[] = [
    {
      key: 'recorded_at',
      header: 'Recorded',
      render: (v) => (
        <span className="font-mono text-xs tabular-nums">
          {new Date(v.recorded_at).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'bp',
      header: 'BP (mmHg)',
      align: 'right',
      render: (v) => (
        <span className="font-mono tabular-nums">
          {v.systolic != null && v.diastolic != null ? `${v.systolic}/${v.diastolic}` : '—'}
        </span>
      ),
    },
    {
      key: 'hr',
      header: 'Heart Rate',
      align: 'right',
      render: (v) => (
        <span className="font-mono tabular-nums">
          {v.heart_rate != null ? `${v.heart_rate} bpm` : '—'}
        </span>
      ),
    },
    {
      key: 'sugar',
      header: 'Blood Sugar',
      align: 'right',
      render: (v) => (
        <span className="font-mono tabular-nums">
          {v.blood_sugar != null ? `${v.blood_sugar} mg/dL` : '—'}
        </span>
      ),
    },
    {
      key: 'chol',
      header: 'Cholesterol',
      align: 'right',
      render: (v) => (
        <span className="font-mono tabular-nums">
          {v.cholesterol != null ? `${v.cholesterol} mg/dL` : '—'}
        </span>
      ),
    },
    {
      key: 'weight',
      header: 'Weight',
      align: 'right',
      render: (v) => (
        <span className="font-mono tabular-nums">
          {v.weight_kg != null ? `${v.weight_kg} kg` : '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recorded Vitals & Trends
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Historical clinical measurements only; charts do not constitute automated diagnoses.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setFormError(null);
            reset();
            setModalOpen(true);
          }}
        >
          Add reading
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : vitals.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No vitals recorded yet"
          description="Log blood pressure, heart rate, blood sugar, cholesterol, or weight to build time-series trends."
          action={
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setFormError(null);
                reset();
                setModalOpen(true);
              }}
            >
              Record first reading
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest Blood Pressure</p>
              <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {latest?.systolic != null && latest?.diastolic != null
                  ? `${latest.systolic}/${latest.diastolic}`
                  : '—'}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">mmHg</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest Heart Rate</p>
              <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {latest?.heart_rate != null ? latest.heart_rate : '—'}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">bpm</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest Blood Sugar</p>
              <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {latest?.blood_sugar != null ? latest.blood_sugar : '—'}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">mg/dL</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest Weight</p>
              <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {latest?.weight_kg != null ? latest.weight_kg : '—'}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">kg</p>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Cardiovascular Trend (BP & Heart Rate)
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#64748b" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0D1322',
                        border: '1px solid #1E293B',
                        borderRadius: '8px',
                        color: '#F1F5F9',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="systolic"
                      name="Systolic"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="diastolic"
                      name="Diastolic"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="heart_rate"
                      name="Heart Rate"
                      stroke="#F43F5E"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Metabolic & Weight Trend
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#64748b" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0D1322',
                        border: '1px solid #1E293B',
                        borderRadius: '8px',
                        color: '#F1F5F9',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="blood_sugar"
                      name="Blood Sugar"
                      stroke="#10B981"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="cholesterol"
                      name="Cholesterol"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="weight_kg"
                      name="Weight (kg)"
                      stroke="#A855F7"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <Table
            columns={columns}
            rows={[...vitals].reverse()}
            rowKey={(v) => v.id}
          />
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Vitals Reading"
        description="Enter any combination of measurements (both systolic and diastolic required for BP)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-vital-form" loading={isSubmitting}>
              Save reading
            </Button>
          </>
        }
      >
        <form
          id="add-vital-form"
          onSubmit={handleSubmit(async (vals) => {
            setFormError(null);
            await createMutation.mutateAsync({
              systolic: vals.systolic?.trim() ? Number(vals.systolic) : null,
              diastolic: vals.diastolic?.trim() ? Number(vals.diastolic) : null,
              heart_rate: vals.heart_rate?.trim() ? Number(vals.heart_rate) : null,
              cholesterol: vals.cholesterol?.trim() ? Number(vals.cholesterol) : null,
              blood_sugar: vals.blood_sugar?.trim() ? Number(vals.blood_sugar) : null,
              weight_kg: vals.weight_kg?.trim() ? Number(vals.weight_kg) : null,
            });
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
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Systolic BP (mmHg)"
              type="number"
              placeholder="120"
              error={errors.systolic?.message}
              {...register('systolic')}
            />
            <Input
              label="Diastolic BP (mmHg)"
              type="number"
              placeholder="80"
              error={errors.diastolic?.message}
              {...register('diastolic')}
            />
            <Input
              label="Heart Rate (bpm)"
              type="number"
              placeholder="72"
              error={errors.heart_rate?.message}
              {...register('heart_rate')}
            />
            <Input
              label="Weight (kg)"
              type="number"
              step="0.1"
              placeholder="70.5"
              error={errors.weight_kg?.message}
              {...register('weight_kg')}
            />
            <Input
              label="Blood Sugar (mg/dL)"
              type="number"
              step="0.1"
              placeholder="95"
              error={errors.blood_sugar?.message}
              {...register('blood_sugar')}
            />
            <Input
              label="Cholesterol (mg/dL)"
              type="number"
              step="0.1"
              placeholder="180"
              error={errors.cholesterol?.message}
              {...register('cholesterol')}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}

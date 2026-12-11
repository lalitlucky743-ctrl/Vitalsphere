import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { RoleGuard } from '../auth/ProtectedRoute';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Input } from '../../shared/components/Input';
import { Modal } from '../../shared/components/Modal';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { ApiError } from '../../shared/lib/apiClient';
import { useUiStore } from '../../shared/stores/uiStore';
import type { MedicalRecordCreateInput, MedicalRecordType } from '../../shared/types/api';
import {
  createPatientRecord,
  deletePatientRecord,
  listPatientRecords,
} from './clinicalApi';

const recordSchema = z.object({
  type: z.enum(['allergy', 'history', 'medication']),
  title: z.string().trim().min(2, 'Title is required (min 2 chars).').max(200),
  notes: z.string().trim().max(2000).optional(),
  started_at: z.string().optional(),
});

type RecordFormValues = z.infer<typeof recordSchema>;

const TYPE_TONE: Record<MedicalRecordType, 'warning' | 'info' | 'success'> = {
  allergy: 'warning',
  history: 'info',
  medication: 'success',
};

export function PatientRecordsTab({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [filterType, setFilterType] = useState<'all' | MedicalRecordType>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['patient-records', patientId, filterType],
    queryFn: () =>
      listPatientRecords(patientId, filterType === 'all' ? undefined : filterType),
  });

  const createMutation = useMutation({
    mutationFn: (payload: MedicalRecordCreateInput) =>
      createPatientRecord(patientId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['patient-records', patientId] });
      addToast({ variant: 'success', title: 'Medical record added' });
      setModalOpen(false);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save record.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (recordId: string) => deletePatientRecord(patientId, recordId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['patient-records', patientId] });
      addToast({ variant: 'info', title: 'Medical record removed' });
    },
    onError: (err) => {
      addToast({
        variant: 'error',
        title: 'Unable to delete record',
        description: err instanceof ApiError ? err.message : 'Permission denied.',
      });
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RecordFormValues>({
    resolver: zodResolver(recordSchema),
    defaultValues: { type: 'allergy', title: '', notes: '', started_at: '' },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 p-1 bg-slate-100/70 dark:bg-[#090E1A]">
          {(['all', 'allergy', 'history', 'medication'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilterType(item)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                filterType === item
                  ? 'bg-white dark:bg-[#11192B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item === 'all' ? 'All types' : item}
            </button>
          ))}
        </div>

        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setFormError(null);
            reset({ type: 'allergy', title: '', notes: '', started_at: '' });
            setModalOpen(true);
          }}
        >
          Add record
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : records.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No medical records in this view"
          description="Document patient allergies, past clinical history, or active medications."
          action={
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setFormError(null);
                reset();
                setModalOpen(true);
              }}
            >
              Add first record
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322]">
          {records.map((rec) => (
            <div key={rec.id} className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Badge tone={TYPE_TONE[rec.type]} className="capitalize">
                    {rec.type}
                  </Badge>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {rec.title}
                  </h3>
                </div>
                {rec.notes && (
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {rec.notes}
                  </p>
                )}
                <p className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                  {rec.started_at ? `Started ${rec.started_at} · ` : ''}
                  Logged {new Date(rec.created_at).toLocaleDateString()}
                </p>
              </div>

              <RoleGuard allowedRoles={['admin', 'doctor']}>
                <button
                  type="button"
                  aria-label={`Delete record ${rec.title}`}
                  onClick={() => deleteMutation.mutate(rec.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </RoleGuard>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Medical Record"
        description="Log an allergy, medical history item, or medication."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-record-form" loading={isSubmitting}>
              Save record
            </Button>
          </>
        }
      >
        <form
          id="add-record-form"
          onSubmit={handleSubmit(async (vals) => {
            setFormError(null);
            await createMutation.mutateAsync({
              type: vals.type,
              title: vals.title.trim(),
              notes: vals.notes?.trim() || null,
              started_at: vals.started_at?.trim() || null,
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
          <Select
            label="Record Type"
            error={errors.type?.message}
            options={[
              { value: 'allergy', label: 'Allergy' },
              { value: 'history', label: 'Medical History' },
              { value: 'medication', label: 'Medication' },
            ]}
            {...register('type')}
          />
          <Input
            label="Title"
            placeholder="e.g. Penicillin allergy or Lisinopril 10mg"
            error={errors.title?.message}
            {...register('title')}
          />
          <Input
            label="Start Date (optional)"
            type="date"
            error={errors.started_at?.message}
            {...register('started_at')}
          />
          <div className="space-y-1.5">
            <label
              htmlFor="record-notes"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Clinical Notes (optional)
            </label>
            <textarea
              id="record-notes"
              rows={3}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0B111E] p-3 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
              placeholder="Dosage, reaction severity, or context..."
              {...register('notes')}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}

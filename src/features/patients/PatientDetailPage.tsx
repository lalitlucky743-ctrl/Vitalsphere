import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Printer } from 'lucide-react';
import { getPatient, updatePatient } from './patientsApi';
import { PatientActivityTab } from './PatientActivityTab';
import { PatientAppointmentsTab } from './PatientAppointmentsTab';
import { PatientFormDrawer } from './PatientFormDrawer';
import { PatientRecordsTab } from './PatientRecordsTab';
import { PatientVitalsTab } from './PatientVitalsTab';
import { Button } from '../../shared/components/Button';
import { Skeleton } from '../../shared/components/Skeleton';
import { Tabs, type TabItem } from '../../shared/components/Tabs';
import { useUiStore } from '../../shared/stores/uiStore';
import type { PatientUpdateInput } from '../../shared/types/api';

type ProfileTab = 'overview' | 'vitals' | 'records' | 'appointments' | 'activity';

const PROFILE_TABS: TabItem<ProfileTab>[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'vitals', label: 'Vitals' },
  { id: 'records', label: 'Medical Records' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'activity', label: 'Activity' },
];

export function PatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [editOpen, setEditOpen] = useState(false);

  const { data: patient, isLoading, isError, error } = useQuery({
    queryKey: ['patient', patientId],
    queryFn: () => getPatient(patientId!),
    enabled: Boolean(patientId),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PatientUpdateInput }) =>
      updatePatient(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['patient', updated.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['patients'] });
      addToast({ variant: 'success', title: `Updated ${updated.code} · ${updated.name}` });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (isError || !patient) {
    return (
      <div className="space-y-4">
        <Link
          to="/patients"
          className="inline-flex items-center gap-1.5 text-sm text-blue-600 dark:text-cyan-400 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to patients</span>
        </Link>
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-6 text-sm text-rose-800 dark:text-rose-200">
          {error instanceof Error ? error.message : 'Patient record not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/patients"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Patients directory</span>
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {patient.name}
            </h1>
            <span className="font-mono text-sm font-semibold text-blue-600 dark:text-cyan-400">
              {patient.code}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="capitalize">{patient.gender.replace('_', ' ')}</span> · Age{' '}
            <span className="font-mono tabular-nums">{patient.age}</span> · {patient.city}
          </p>
        </div>

        <div className="flex items-center gap-2.5 print:hidden">
          <Button
            variant="secondary"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={() => window.print()}
          >
            Print summary
          </Button>
          <Button
            leftIcon={<Pencil className="h-4 w-4" />}
            onClick={() => setEditOpen(true)}
          >
            Edit details
          </Button>
        </div>
      </div>

      <Tabs
        tabs={PROFILE_TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
        className="print:hidden"
      />

      {activeTab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <section className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Demographics & Measurements
            </h2>
            <dl className="grid sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Date of Birth</dt>
                <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {patient.date_of_birth} (Age {patient.age})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Phone</dt>
                <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                  {patient.phone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">City</dt>
                <dd className="mt-1 text-slate-900 dark:text-slate-100">{patient.city}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Height / Weight / BMI
                </dt>
                <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {patient.height_m != null ? `${patient.height_m}m` : '—'} ·{' '}
                  {patient.weight_kg != null ? `${patient.weight_kg}kg` : '—'} · BMI{' '}
                  {patient.bmi != null ? patient.bmi.toFixed(2) : '—'}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Emergency Contact
            </h2>
            {patient.emergency_contact ? (
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Name</dt>
                  <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
                    {patient.emergency_contact.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Relationship</dt>
                  <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
                    {patient.emergency_contact.relationship}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Phone</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 dark:text-slate-100">
                    {patient.emergency_contact.phone}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No emergency contact recorded.
              </p>
            )}
          </section>
        </div>
      )}

      {activeTab === 'vitals' && <PatientVitalsTab patientId={patient.id} />}
      {activeTab === 'records' && <PatientRecordsTab patientId={patient.id} />}
      {activeTab === 'appointments' && <PatientAppointmentsTab patientId={patient.id} />}
      {activeTab === 'activity' && <PatientActivityTab patientId={patient.id} />}

      <PatientFormDrawer
        open={editOpen}
        patient={patient}
        onClose={() => setEditOpen(false)}
        onSaveCreate={async () => {}}
        onSaveUpdate={async (id, payload) => {
          await updateMutation.mutateAsync({ id, payload });
        }}
      />
    </div>
  );
}

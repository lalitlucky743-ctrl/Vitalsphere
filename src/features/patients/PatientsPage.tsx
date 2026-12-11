import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { RoleGuard } from '../auth/ProtectedRoute';
import {
  createPatient,
  deletePatient,
  downloadPatientsCsv,
  listPatients,
  restorePatient,
  updatePatient,
} from './patientsApi';
import { PatientFormDrawer } from './PatientFormDrawer';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Input } from '../../shared/components/Input';
import { Select } from '../../shared/components/Select';
import { Table, type TableColumn } from '../../shared/components/Table';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { ApiError } from '../../shared/lib/apiClient';
import { useUiStore } from '../../shared/stores/uiStore';
import type { Patient, PatientCreateInput, PatientUpdateInput } from '../../shared/types/api';

type SortField = 'code' | 'name' | 'created_at' | 'date_of_birth' | 'city';

export function PatientsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userRole = useAuthStore((s) => s.user?.role);
  const canDelete = userRole === 'admin' || userRole === 'doctor';

  const addToast = useUiStore((s) => s.addToast);
  const savedFilters = useUiStore((s) => s.savedFilters);
  const savePatientFilter = useUiStore((s) => s.savePatientFilter);
  const deleteSavedFilter = useUiStore((s) => s.deleteSavedFilter);

  const [search, setSearch] = useState('');
  const [gender, setGender] = useState('');
  const [city, setCity] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const debouncedSearch = useDebounce(search, 250);
  const debouncedCity = useDebounce(city, 250);

  const queryParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      gender: gender || undefined,
      city: debouncedCity || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
      page,
      page_size: pageSize,
    }),
    [debouncedSearch, gender, debouncedCity, sortBy, sortDir, page, pageSize]
  );

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['patients', queryParams],
    queryFn: () => listPatients(queryParams),
  });

  const createMutation = useMutation({
    mutationFn: (payload: PatientCreateInput) => createPatient(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['patients'] });
      addToast({
        variant: 'success',
        title: `Registered ${created.code} · ${created.name}`,
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PatientUpdateInput }) =>
      updatePatient(id, payload),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['patients'] });
      addToast({
        variant: 'success',
        title: `Updated ${updated.code} · ${updated.name}`,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (patient: Patient) => deletePatient(patient.id),
    onSuccess: (_, patient) => {
      void queryClient.invalidateQueries({ queryKey: ['patients'] });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(patient.id);
        return next;
      });
      addToast({
        variant: 'info',
        title: `Archived ${patient.code} · ${patient.name}`,
        description: 'Patient was soft-deleted and hidden from active lists.',
        actionLabel: 'Undo',
        onAction: async () => {
          await restorePatient(patient.id);
          await queryClient.invalidateQueries({ queryKey: ['patients'] });
          addToast({
            variant: 'success',
            title: `Restored ${patient.code} · ${patient.name}`,
          });
        },
      });
    },
    onError: (err) => {
      addToast({
        variant: 'error',
        title: 'Unable to archive patient',
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  const handleBulkDelete = async () => {
    const rows = data?.items ?? [];
    const targets = rows.filter((r) => selectedIds.has(r.id));
    if (targets.length === 0) return;

    try {
      await Promise.all(targets.map((t) => deletePatient(t.id)));
      setSelectedIds(new Set());
      await queryClient.invalidateQueries({ queryKey: ['patients'] });
      addToast({
        variant: 'info',
        title: `Archived ${targets.length} patient(s)`,
        actionLabel: 'Undo all',
        onAction: async () => {
          await Promise.all(targets.map((t) => restorePatient(t.id)));
          await queryClient.invalidateQueries({ queryKey: ['patients'] });
        },
      });
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Bulk archive failed',
        description: err instanceof ApiError ? err.message : 'Please try again.',
      });
    }
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      await downloadPatientsCsv(queryParams);
      addToast({ variant: 'success', title: 'Exported patients.csv' });
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'CSV export failed',
        description: err instanceof ApiError ? err.message : 'Unable to export.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleSort = (colKey: string) => {
    const nextField = colKey as SortField;
    if (sortBy === nextField) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(nextField);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleSaveCurrentFilter = () => {
    const labelParts = [
      search && `"${search}"`,
      gender && gender,
      city && city,
    ].filter(Boolean);
    const label = labelParts.length > 0 ? labelParts.join(' · ') : `Sorted by ${sortBy}`;
    savePatientFilter({
      label,
      search,
      gender,
      city,
      sortBy,
      sortDir,
    });
    addToast({ variant: 'success', title: `Saved filter "${label}"` });
  };

  const rows = data?.items ?? [];
  const meta = data?.meta;

  const columns: TableColumn<Patient>[] = [
    {
      key: 'code',
      header: 'Code',
      sortKey: 'code',
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-blue-600 dark:text-cyan-400">
          {p.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Patient',
      sortKey: 'name',
      render: (p) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">{p.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{p.phone}</p>
        </div>
      ),
    },
    {
      key: 'gender',
      header: 'Gender',
      render: (p) => (
        <span className="capitalize text-slate-600 dark:text-slate-300">
          {p.gender.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'age',
      header: 'Age',
      sortKey: 'date_of_birth',
      align: 'right',
      render: (p) => <span className="font-mono tabular-nums">{p.age}</span>,
    },
    {
      key: 'city',
      header: 'City',
      sortKey: 'city',
      render: (p) => <span>{p.city}</span>,
    },
    {
      key: 'bmi',
      header: 'BMI',
      align: 'right',
      render: (p) => (
        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {p.bmi != null ? p.bmi.toFixed(1) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div
          className="inline-flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            title="Edit patient"
            aria-label={`Edit ${p.name}`}
            onClick={() => {
              setEditingPatient(p);
              setDrawerOpen(true);
            }}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <RoleGuard allowedRoles={['admin', 'doctor']}>
            <button
              type="button"
              title="Archive patient"
              aria-label={`Archive ${p.name}`}
              onClick={() => deleteMutation.mutate(p)}
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </RoleGuard>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Patients Directory
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Server-side search, filtering, sorting, and clinic-isolated records.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            loading={isExporting}
            onClick={() => void handleExportCsv()}
          >
            Export CSV
          </Button>
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditingPatient(null);
              setDrawerOpen(true);
            }}
          >
            Add patient
          </Button>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              aria-label="Search patients"
              placeholder="Search by name, code, city, or phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by gender"
            value={gender}
            onChange={(e) => {
              setGender(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All genders' },
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
              { value: 'non_binary', label: 'Non-binary' },
              { value: 'other', label: 'Other' },
            ]}
          />
          <Input
            aria-label="Filter by city"
            placeholder="Filter by city..."
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveCurrentFilter}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-cyan-400 cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Save current filter</span>
            </button>

            {savedFilters.map((preset) => (
              <div
                key={preset.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#11192B] px-2.5 py-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSearch(preset.search);
                    setGender(preset.gender);
                    setCity(preset.city);
                    setSortBy(preset.sortBy);
                    setSortDir(preset.sortDir);
                    setPage(1);
                  }}
                  className="font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-cyan-400 cursor-pointer"
                >
                  {preset.label}
                </button>
                <button
                  type="button"
                  aria-label={`Remove saved filter ${preset.label}`}
                  onClick={() => deleteSavedFilter(preset.id)}
                  className="text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          {(search || gender || city) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setGender('');
                setCity('');
                setPage(1);
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && canDelete && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-3">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {selectedIds.size} patient(s) selected
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSelectedIds(new Set())}>
              Clear
            </Button>
            <Button
              size="sm"
              variant="danger"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => void handleBulkDelete()}
            >
              Archive selected
            </Button>
          </div>
        </div>
      )}

      {isError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-5 text-sm text-rose-800 dark:text-rose-200"
        >
          {error instanceof Error ? error.message : 'Unable to load patients from API.'}
        </div>
      ) : (
        <Table
          columns={columns}
          rows={rows}
          rowKey={(p) => p.id}
          isLoading={isLoading}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={handleSort}
          selectable={canDelete}
          selectedIds={selectedIds}
          onToggleRow={(id) =>
            setSelectedIds((prev) => {
              const next = new Set(prev);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            })
          }
          onToggleAll={() =>
            setSelectedIds((prev) => {
              if (rows.every((r) => prev.has(r.id))) {
                return new Set();
              }
              return new Set(rows.map((r) => r.id));
            })
          }
          onRowClick={(patient) => navigate(`/patients/${patient.id}`)}
          emptyState={
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No patients match your view"
              description={
                search || gender || city
                  ? 'Try adjusting or clearing your active search filters.'
                  : 'Register your first clinic patient to start managing records.'
              }
              action={
                <Button
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => {
                    setEditingPatient(null);
                    setDrawerOpen(true);
                  }}
                >
                  Add first patient
                </Button>
              }
            />
          }
        />
      )}

      {/* Pagination */}
      {meta && meta.total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="font-mono tabular-nums">
            Showing {(meta.page - 1) * meta.page_size + 1}–
            {Math.min(meta.page * meta.page_size, meta.total)} of {meta.total} patients
          </div>

          <div className="flex items-center gap-3">
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-2.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value={10}>10 / page</option>
              <option value={15}>15 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="px-2 font-mono tabular-nums">
                {meta.page} / {meta.total_pages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.page >= meta.total_pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      <PatientFormDrawer
        open={drawerOpen}
        patient={editingPatient}
        onClose={() => {
          setDrawerOpen(false);
          setEditingPatient(null);
        }}
        onSaveCreate={async (payload) => {
          await createMutation.mutateAsync(payload);
        }}
        onSaveUpdate={async (id, payload) => {
          await updateMutation.mutateAsync({ id, payload });
        }}
      />
    </div>
  );
}

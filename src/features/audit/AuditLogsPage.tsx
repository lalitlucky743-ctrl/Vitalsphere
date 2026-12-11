import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Select } from '../../shared/components/Select';
import { Table, type TableColumn } from '../../shared/components/Table';
import type { AuditLogEntry } from '../../shared/types/api';
import { listAuditLogs } from './auditApi';

export function AuditLogsPage() {
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === 'admin';

  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['audit-logs', entity, action, page],
    queryFn: () =>
      listAuditLogs({
        entity: entity || undefined,
        action: action || undefined,
        page,
        page_size: 25,
      }),
    enabled: isAdmin,
  });

  if (!isAdmin) {
    return (
      <div className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Administrator Permission Required
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Clinic audit logs can only be accessed by clinic administrators.
          </p>
        </div>
      </div>
    );
  }

  const columns: TableColumn<AuditLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (entry) => (
        <span className="font-mono text-xs tabular-nums">
          {new Date(entry.timestamp).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'User',
      render: (entry) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">
            {entry.user_name ?? 'System'}
          </p>
          {entry.user_email && (
            <p className="text-xs text-slate-500 dark:text-slate-400">{entry.user_email}</p>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (entry) => (
        <Badge
          tone={
            entry.action === 'DELETE' || entry.action === 'LOGIN_FAILED'
              ? 'danger'
              : entry.action === 'CREATE' || entry.action === 'RESTORE'
                ? 'success'
                : 'neutral'
          }
        >
          {entry.action}
        </Badge>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (entry) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
          {entry.entity}
        </span>
      ),
    },
    {
      key: 'entity_id',
      header: 'Target ID',
      render: (entry) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {entry.entity_id.slice(0, 12)}
        </span>
      ),
    },
    {
      key: 'ip',
      header: 'IP',
      align: 'right',
      render: (entry) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {entry.ip ?? '—'}
        </span>
      ),
    },
  ];

  const meta = data?.meta;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Audit Log
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Clinic-wide security and clinical access trail recorded by the server.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Select
          aria-label="Filter by entity"
          value={entity}
          onChange={(e) => {
            setEntity(e.target.value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All entities' },
            { value: 'patient', label: 'patient' },
            { value: 'vital', label: 'vital' },
            { value: 'medical_record', label: 'medical_record' },
            { value: 'appointment', label: 'appointment' },
            { value: 'user', label: 'user' },
            { value: 'clinic', label: 'clinic' },
          ]}
        />
        <Select
          aria-label="Filter by action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All actions' },
            { value: 'VIEW', label: 'VIEW' },
            { value: 'CREATE', label: 'CREATE' },
            { value: 'UPDATE', label: 'UPDATE' },
            { value: 'DELETE', label: 'DELETE' },
            { value: 'RESTORE', label: 'RESTORE' },
            { value: 'EXPORT', label: 'EXPORT' },
            { value: 'LOGIN', label: 'LOGIN' },
            { value: 'LOGIN_FAILED', label: 'LOGIN_FAILED' },
          ]}
        />
      </div>

      {isError ? (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-5 text-sm text-rose-800 dark:text-rose-200">
          {error instanceof Error ? error.message : 'Unable to load audit logs.'}
        </div>
      ) : (
        <Table
          columns={columns}
          rows={data?.items ?? []}
          rowKey={(entry) => entry.id}
          isLoading={isLoading}
          emptyState={
            <EmptyState
              title="No audit events match filters"
              description="Try clearing the entity or action filters."
            />
          }
        />
      )}

      {meta && meta.total > 0 && (
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Total {meta.total} events · Page {meta.page} of {meta.total_pages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={meta.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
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
      )}
    </div>
  );
}

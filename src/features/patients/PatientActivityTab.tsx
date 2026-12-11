import { useQuery } from '@tanstack/react-query';
import { Shield } from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { listAuditLogs } from '../audit/auditApi';
import { Badge } from '../../shared/components/Badge';
import { Skeleton } from '../../shared/components/Skeleton';

export function PatientActivityTab({ patientId }: { patientId: string }) {
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === 'admin';

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['audit-logs', 'patient', patientId],
    queryFn: () =>
      listAuditLogs({
        entity: 'patient',
        entity_id: patientId,
        page: 1,
        page_size: 50,
      }),
    enabled: isAdmin,
  });

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 flex items-start gap-3">
        <Shield className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Administrator Audit Access Required
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Patient access and mutation audit logs are viewable only by clinic
            administrators.
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-5 text-sm text-rose-800 dark:text-rose-200">
        {error instanceof Error ? error.message : 'Unable to load activity trail.'}
      </div>
    );
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
        Patient Audit Activity
      </h2>

      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 text-sm text-slate-500 dark:text-slate-400">
          No audit events recorded for this patient yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322]">
          {items.map((entry) => (
            <div
              key={entry.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
            >
              <div className="flex items-center gap-2.5 flex-wrap">
                <Badge tone="neutral">{entry.action}</Badge>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {entry.user_name ?? 'System'}
                </span>
                {entry.user_email && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    ({entry.user_email})
                  </span>
                )}
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {new Date(entry.timestamp).toLocaleString()}
                {entry.ip ? ` · ${entry.ip}` : ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

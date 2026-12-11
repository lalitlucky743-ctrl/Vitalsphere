import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BarChart3, Box, Calendar, Info, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAnalyticsDemographics, getAnalyticsOverview } from '../analytics/analyticsApi';
import { listAppointments } from '../appointments/appointmentsApi';
import { useAuthStore } from '../auth/authStore';
import { AnimatedCounter } from '../../shared/components/AnimatedCounter';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Skeleton } from '../../shared/components/Skeleton';
import { TiltCard } from '../../shared/components/TiltCard';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  const { todayStart, todayEnd } = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { todayStart: start.toISOString(), todayEnd: end.toISOString() };
  }, []);

  const overviewQuery = useQuery({
    queryKey: ['analytics', 'overview', 'dashboard'],
    queryFn: () => getAnalyticsOverview(),
  });

  const demographicsQuery = useQuery({
    queryKey: ['analytics', 'demographics', 'dashboard'],
    queryFn: () => getAnalyticsDemographics(),
  });

  const todayApptsQuery = useQuery({
    queryKey: ['appointments', 'today', todayStart],
    queryFn: () =>
      listAppointments({
        start_from: todayStart,
        end_to: todayEnd,
        page: 1,
        page_size: 6,
      }),
  });

  const ov = overviewQuery.data;
  const demo = demographicsQuery.data;
  const totalBmiCount = useMemo(
    () => (demo?.bmi_distribution ?? []).reduce((sum, item) => sum + item.count, 0),
    [demo]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Clinic Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {user?.clinic?.name ?? 'Clinic workspace'} · Signed in as {user?.name} ({user?.role})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/analytics">
            <Button variant="secondary" leftIcon={<BarChart3 className="h-4 w-4" />}>
              Full analytics
            </Button>
          </Link>
          <Link to="/patients">
            <Button leftIcon={<Users className="h-4 w-4" />}>Open patient directory</Button>
          </Link>
        </div>
      </div>

      {/* 4 Live SQL-Aggregated KPI Cards with subtle 3D tilt */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TiltCard className="p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Patients
          </p>
          {overviewQuery.isLoading ? (
            <Skeleton className="h-8 w-20" />
          ) : overviewQuery.isError ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">Unable to load</p>
          ) : (
            <p className="text-3xl font-semibold text-slate-900 dark:text-white">
              <AnimatedCounter value={ov?.total_patients ?? 0} />
            </p>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            SQL total across active records
          </p>
        </TiltCard>

        <TiltCard className="p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Appointments Today
          </p>
          {overviewQuery.isLoading ? (
            <Skeleton className="h-8 w-20" />
          ) : overviewQuery.isError ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">Unable to load</p>
          ) : (
            <p className="text-3xl font-semibold text-slate-900 dark:text-white">
              <AnimatedCounter value={ov?.appointments_today ?? 0} />
            </p>
          )}
          <Link
            to="/appointments"
            className="inline-block text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline"
          >
            Open schedule calendar
          </Link>
        </TiltCard>

        <TiltCard className="p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Upcoming Visits
          </p>
          {overviewQuery.isLoading ? (
            <Skeleton className="h-8 w-20" />
          ) : overviewQuery.isError ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">Unable to load</p>
          ) : (
            <p className="text-3xl font-semibold text-slate-900 dark:text-white">
              <AnimatedCounter value={ov?.upcoming_appointments ?? 0} />
            </p>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Scheduled from current time
          </p>
        </TiltCard>

        <TiltCard className="p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mean Population BMI
          </p>
          {overviewQuery.isLoading ? (
            <Skeleton className="h-8 w-20" />
          ) : overviewQuery.isError ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">Unable to load</p>
          ) : (
            <p className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
              {ov?.average_bmi != null ? (
                <AnimatedCounter value={ov.average_bmi} decimals={1} />
              ) : (
                '—'
              )}
            </p>
          )}
          <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {ov?.average_heart_rate != null
              ? `Mean HR: ${ov.average_heart_rate.toFixed(1)} bpm`
              : `${ov?.total_vitals_readings ?? 0} vitals recorded`}
          </p>
        </TiltCard>
      </div>

      {/* Statistical notice + 3D Anatomy link */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Info className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />
          <span>
            Population statistics only. Clinic averages and distributions never constitute medical
            diagnoses.
          </span>
        </div>
        <Link
          to="/anatomy"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-cyan-400 whitespace-nowrap"
        >
          <Box className="h-3.5 w-3.5" aria-hidden="true" />
          <span>3D Anatomy</span>
          <Badge tone="info">Interactive 3D</Badge>
        </Link>
      </div>

      {/* Patient Growth Chart & Demographics Summary */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Monthly Patient Growth
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Server-aggregated registrations by month
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              <span>Explore charts</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="h-60 w-full">
            {overviewQuery.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : !ov || ov.patient_growth.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                No patient registration history yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ov.patient_growth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} stroke="#64748b" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1322',
                      border: '1px solid #1E293B',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="New Patients"
                    stroke="#38BDF8"
                    fill="#38BDF8"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              BMI & City Breakdown
            </h2>
            <span className="text-[11px] font-mono text-slate-400">SQL count</span>
          </div>

          {demographicsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          ) : !demo || (demo.bmi_distribution.length === 0 && demo.by_city.length === 0) ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No demographic records yet.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  BMI Bands
                </p>
                {demo.bmi_distribution.map((band) => {
                  const pct = totalBmiCount > 0 ? Math.round((band.count / totalBmiCount) * 100) : 0;
                  return (
                    <div key={band.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-slate-200">{band.label}</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {band.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-500 dark:bg-cyan-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {demo.by_city.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Top Cities
                  </p>
                  {demo.by_city.slice(0, 4).map((cityItem) => (
                    <div
                      key={cityItem.label}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-700 dark:text-slate-200 truncate">
                        {cityItem.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {cityItem.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Today's Appointments & Recent Activity Feed */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>Today&apos;s Appointments</span>
            </h2>
            <Link
              to="/appointments"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              <span>Calendar</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {todayApptsQuery.isLoading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : !todayApptsQuery.data || todayApptsQuery.data.items.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No appointments scheduled for today.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {todayApptsQuery.data.items.map((appt) => (
                <Link
                  key={appt.id}
                  to={`/patients/${appt.patient_id}`}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-[#131C31] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {appt.patient_code} · {appt.patient_name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {appt.reason} · {appt.doctor_name}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {new Date(appt.start_time).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Clinic Activity
            </h2>
            {user?.role === 'admin' ? (
              <Link
                to="/audit-logs"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
              >
                <span>Audit log</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <span className="text-xs text-slate-400">Latest events</span>
            )}
          </div>

          {overviewQuery.isLoading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : !ov || ov.recent_activity.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No recent clinic activity recorded.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {ov.recent_activity.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.action} · {item.entity}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.actor_name ?? 'Clinic staff'}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

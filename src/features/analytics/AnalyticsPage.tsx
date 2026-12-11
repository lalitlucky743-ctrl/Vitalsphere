import { lazy, Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Box, Download, Info } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedCounter } from '../../shared/components/AnimatedCounter';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Input } from '../../shared/components/Input';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { useUiStore } from '../../shared/stores/uiStore';
import {
  getAnalyticsDemographics,
  getAnalyticsOverview,
  getAnalyticsVitalsTrends,
} from './analyticsApi';

const CityAnalytics3D = lazy(() =>
  import('./CityAnalytics3D').then((m) => ({ default: m.CityAnalytics3D }))
);

const CHART_COLORS = ['#38BDF8', '#3B82F6', '#8B5CF6', '#10B981', '#F59E0B'];

function safeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AnalyticsPage() {
  const addToast = useUiStore((s) => s.addToast);

  const [cityViewMode, setCityViewMode] = useState<'2d' | '3d'>('2d');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [gender, setGender] = useState('');
  const [city, setCity] = useState('');
  const debouncedCity = useDebounce(city, 250);

  const filters = useMemo(
    () => ({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      gender: gender || undefined,
      city: debouncedCity || undefined,
    }),
    [dateFrom, dateTo, gender, debouncedCity]
  );

  const overviewQuery = useQuery({
    queryKey: ['analytics', 'overview', filters],
    queryFn: () => getAnalyticsOverview(filters),
  });

  const demographicsQuery = useQuery({
    queryKey: ['analytics', 'demographics', filters],
    queryFn: () => getAnalyticsDemographics(filters),
  });

  const trendsQuery = useQuery({
    queryKey: ['analytics', 'vitals-trends', filters],
    queryFn: () => getAnalyticsVitalsTrends(filters),
  });

  const handleExportCsv = () => {
    const ov = overviewQuery.data;
    const demo = demographicsQuery.data;
    const trends = trendsQuery.data;
    if (!ov || !demo || !trends) return;

    const lines: string[] = [
      'Section,Label_Or_Period,Metric,Value',
      [
        'Overview',
        'Current Filter',
        'Total Patients',
        ov.total_patients,
      ]
        .map(safeCsvCell)
        .join(','),
      [
        'Overview',
        'Current Filter',
        'Total Vitals Readings',
        ov.total_vitals_readings,
      ]
        .map(safeCsvCell)
        .join(','),
      [
        'Overview',
        'Current Filter',
        'Average BMI',
        ov.average_bmi ?? 'N/A',
      ]
        .map(safeCsvCell)
        .join(','),
      [
        'Overview',
        'Current Filter',
        'Average Heart Rate',
        ov.average_heart_rate ?? 'N/A',
      ]
        .map(safeCsvCell)
        .join(','),
    ];

    for (const item of demo.bmi_distribution) {
      lines.push(['BMI Distribution', item.label, 'Count', item.count].map(safeCsvCell).join(','));
    }
    for (const item of demo.by_gender) {
      lines.push(['Gender Distribution', item.label, 'Count', item.count].map(safeCsvCell).join(','));
    }
    for (const item of demo.by_city) {
      lines.push(['City Distribution', item.label, 'Count', item.count].map(safeCsvCell).join(','));
    }
    for (const pt of trends.series) {
      lines.push(
        ['Vitals Trend', pt.period, 'Avg Systolic', pt.avg_systolic ?? '']
          .map(safeCsvCell)
          .join(',')
      );
      lines.push(
        ['Vitals Trend', pt.period, 'Avg Diastolic', pt.avg_diastolic ?? '']
          .map(safeCsvCell)
          .join(',')
      );
      lines.push(
        ['Vitals Trend', pt.period, 'Avg Heart Rate', pt.avg_heart_rate ?? '']
          .map(safeCsvCell)
          .join(',')
      );
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'vitalsphere-analytics.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast({ variant: 'success', title: 'Exported analytics dataset CSV' });
  };

  const isLoading =
    overviewQuery.isLoading || demographicsQuery.isLoading || trendsQuery.isLoading;

  const ov = overviewQuery.data;
  const demo = demographicsQuery.data;
  const trends = trendsQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Clinic Statistics & Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time SQL aggregations computed across your clinic&apos;s patient records and vitals.
          </p>
        </div>
        <Button
          variant="secondary"
          leftIcon={<Download className="h-4 w-4" />}
          disabled={!ov || !demo || !trends}
          onClick={handleExportCsv}
        >
          Export chart data
        </Button>
      </div>

      <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-3 flex items-center gap-2.5 text-xs text-blue-900 dark:text-cyan-200">
        <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Population statistics only. Displayed averages, distributions, and trends are
          descriptive clinic metrics and never constitute medical diagnoses.
        </span>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
        <Input
          label="From Date"
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <Input
          label="To Date"
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
        />
        <Select
          label="Gender"
          value={gender}
          onChange={(e) => setGender(e.target.value)}
          options={[
            { value: '', label: 'All genders' },
            { value: 'female', label: 'Female' },
            { value: 'male', label: 'Male' },
            { value: 'non_binary', label: 'Non-binary' },
            { value: 'other', label: 'Other' },
          ]}
        />
        <Input
          label="City"
          placeholder="All cities"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <Button
          variant="secondary"
          onClick={() => {
            setDateFrom('');
            setDateTo('');
            setGender('');
            setCity('');
          }}
        >
          Reset filters
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : !ov || !demo || !trends ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Unable to load analytics"
          description="Verify the FastAPI server is running and try again."
        />
      ) : (
        <>
          {/* Summary statistics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Matching Patients (Statistic)
              </p>
              <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-white">
                <AnimatedCounter value={ov.total_patients} />
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recorded Vitals (Statistic)
              </p>
              <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-white">
                <AnimatedCounter value={ov.total_vitals_readings} />
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mean Population BMI
              </p>
              <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {ov.average_bmi != null ? <AnimatedCounter value={ov.average_bmi} decimals={1} /> : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mean Heart Rate (bpm)
              </p>
              <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {ov.average_heart_rate != null ? (
                  <AnimatedCounter value={ov.average_heart_rate} decimals={1} />
                ) : (
                  '—'
                )}
              </p>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Monthly Patient Registrations
              </h2>
              <div className="h-64 w-full">
                {ov.patient_growth.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No registration data in selected range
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
                        name="Registrations"
                        stroke="#38BDF8"
                        fill="#38BDF8"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Population Vitals Averages
              </h2>
              <div className="h-64 w-full">
                {trends.series.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No vitals readings in selected range
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trends.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                      <XAxis dataKey="period" tick={{ fontSize: 11 }} stroke="#64748b" />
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
                        dataKey="avg_systolic"
                        name="Avg Systolic"
                        stroke="#38BDF8"
                        strokeWidth={2}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="avg_diastolic"
                        name="Avg Diastolic"
                        stroke="#3B82F6"
                        strokeWidth={2}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="avg_heart_rate"
                        name="Avg Heart Rate"
                        stroke="#F43F5E"
                        strokeWidth={2}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                BMI Distribution (Statistical Bands)
              </h2>
              <div className="h-64 w-full">
                {demo.bmi_distribution.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No height/weight records yet
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={demo.bmi_distribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#64748b" />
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
                      <Bar dataKey="count" name="Patients" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Gender & City Breakdown
                </h2>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setCityViewMode('2d')}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      cityViewMode === '2d'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    2D Chart
                  </button>
                  <button
                    type="button"
                    onClick={() => setCityViewMode('3d')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      cityViewMode === '3d'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Box className="h-3 w-3" />
                    <span>3D City View</span>
                  </button>
                </div>
              </div>
              {cityViewMode === '3d' ? (
                <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                  <CityAnalytics3D data={demo.by_city} />
                </Suspense>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4 h-64">
                  <div className="h-full">
                    {demo.by_gender.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">
                        No gender data
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={demo.by_gender}
                            dataKey="count"
                            nameKey="label"
                            innerRadius={42}
                            outerRadius={70}
                            paddingAngle={3}
                          >
                            {demo.by_gender.map((_, idx) => (
                              <Cell
                                key={`cell-${idx}`}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0D1322',
                              border: '1px solid #1E293B',
                              borderRadius: '8px',
                              color: '#F1F5F9',
                              fontSize: '12px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                  <div className="h-full">
                    {demo.by_city.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">
                        No city data
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={demo.by_city} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} stroke="#64748b" />
                          <YAxis
                            type="category"
                            dataKey="label"
                            width={80}
                            tick={{ fontSize: 11 }}
                            stroke="#64748b"
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0D1322',
                              border: '1px solid #1E293B',
                              borderRadius: '8px',
                              color: '#F1F5F9',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="count" name="Patients" fill="#06B6D4" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

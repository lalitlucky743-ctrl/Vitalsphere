import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Box,
  Calendar,
  LayoutDashboard,
  Search,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { listPatients } from '../../features/patients/patientsApi';
import { useDebounce } from '../hooks/useDebounce';
import { useKeyboardShortcut } from '../hooks/useKeyboardShortcut';
import { useUiStore } from '../stores/uiStore';
import { cn } from '../lib/cn';

interface CommandItem {
  id: string;
  label: string;
  subtitle: string;
  to: string;
  icon: typeof LayoutDashboard;
}

const NAV_COMMANDS: CommandItem[] = [
  { id: 'nav-overview', label: 'Overview', subtitle: 'Workspace summary', to: '/', icon: LayoutDashboard },
  { id: 'nav-patients', label: 'Patients', subtitle: 'Directory & records', to: '/patients', icon: Users },
  { id: 'nav-appointments', label: 'Appointments', subtitle: 'Clinic calendar', to: '/appointments', icon: Calendar },
  { id: 'nav-analytics', label: 'Analytics', subtitle: 'Statistics & demographics', to: '/analytics', icon: BarChart3 },
  { id: 'nav-anatomy', label: '3D Anatomy', subtitle: 'Interactive 3D explorer', to: '/anatomy', icon: Box },
  { id: 'nav-audit', label: 'Audit Log', subtitle: 'Admin activity trail', to: '/audit-logs', icon: Shield },
  { id: 'nav-settings', label: 'Settings', subtitle: 'Profile, clinic & staff', to: '/settings', icon: Settings },
];

export function CommandPalette() {
  const navigate = useNavigate();
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const debouncedQuery = useDebounce(query, 200);

  useKeyboardShortcut(
    'k',
    () => setOpen(!open),
    { metaOrCtrl: true }
  );

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  const { data: patientResults } = useQuery({
    queryKey: ['command-palette-patients', debouncedQuery],
    queryFn: () => listPatients({ search: debouncedQuery, page: 1, page_size: 5 }),
    enabled: open && debouncedQuery.trim().length >= 2,
  });

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const filteredNav = q
      ? NAV_COMMANDS.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q)
        )
      : NAV_COMMANDS;

    const patientItems: CommandItem[] = (patientResults?.items ?? []).map((patient) => ({
      id: `patient-${patient.id}`,
      label: `${patient.code} · ${patient.name}`,
      subtitle: `${patient.city} · Age ${patient.age}`,
      to: `/patients/${patient.id}`,
      icon: Activity,
    }));

    return [...patientItems, ...filteredNav];
  }, [query, patientResults]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          items.length ? (prev - 1 + items.length) % items.length : 0
        );
      } else if (event.key === 'Enter' && items[selectedIndex]) {
        event.preventDefault();
        navigate(items[selectedIndex].to);
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, selectedIndex, navigate, setOpen]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-slate-950/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or search patients by name or code..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="text-[11px] font-mono text-slate-400 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5">
            ESC
          </kbd>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching pages or patients.
            </li>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      navigate(item.to);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer',
                      active
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0 opacity-80" />
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                      {item.subtitle}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}

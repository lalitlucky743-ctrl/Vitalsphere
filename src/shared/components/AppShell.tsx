import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Box,
  Calendar,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { logout } from '../../features/auth/authApi';
import { AUTH_REQUIRED, useAuthStore } from '../../features/auth/authStore';
import { useUiStore } from '../stores/uiStore';
import { USE_DEMO_DATA } from '../lib/apiClient';
import { cn } from '../lib/cn';
import { CommandPalette } from './CommandPalette';

const BASE_NAV_ITEMS = [
  { label: 'Overview', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Patients', to: '/patients', icon: Users, end: false },
  { label: 'Appointments', to: '/appointments', icon: Calendar, end: false },
  { label: 'Analytics', to: '/analytics', icon: BarChart3, end: false },
  { label: '3D Anatomy', to: '/anatomy', icon: Box, end: false },
  { label: 'Settings', to: '/settings', icon: Settings, end: false },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/patients': 'Patients',
  '/appointments': 'Appointments',
  '/analytics': 'Analytics',
  '/anatomy': '3D Anatomy',
  '/audit-logs': 'Audit Log',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const backendReachable = useAuthStore((s) => s.backendReachable);
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const pageTitle = location.pathname.startsWith('/patients/')
    ? 'Patient Record'
    : ROUTE_TITLES[location.pathname] ?? 'Workspace';

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navItems =
    user?.role === 'admin'
      ? [
          ...BASE_NAV_ITEMS.slice(0, 5),
          { label: 'Audit Log', to: '/audit-logs', icon: Shield, end: false },
          BASE_NAV_ITEMS[5],
        ]
      : BASE_NAV_ITEMS;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
              V
            </div>
            <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              VitalSphere 3D
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                    isActive
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-cyan-300'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        {user && (
          <div className="px-2 space-y-0.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user.role} · {user.clinic?.name ?? 'Clinic'}
            </p>
          </div>
        )}
        {AUTH_REQUIRED ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        ) : (
          <p className="px-2 text-[11px] text-slate-400 dark:text-slate-500">
            {USE_DEMO_DATA ? 'Demo data mode (DB preserved)' : 'Open workspace mode'}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      <CommandPalette />

      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0A0F1D]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-950/65 backdrop-blur-xs"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-64 h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A0F1D]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#070B14]/90 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline truncate">
                {user?.clinic?.name ?? 'VitalSphere 3D'}
              </span>
              <span className="text-slate-400 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {pageTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1322] text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Quick search</span>
              <kbd className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {!backendReachable && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2.5 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/35 px-4 py-2.5 text-xs text-amber-950 dark:text-amber-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                FastAPI server at <code className="font-mono">/api/v1</code> is currently
                unreachable. Start the backend or <code className="font-mono">docker compose up</code>{' '}
                to load and save live clinic data.
              </span>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

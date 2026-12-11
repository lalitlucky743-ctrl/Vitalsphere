import { create } from 'zustand';

export type ThemeMode = 'dark' | 'light';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
}

export interface SavedPatientFilter {
  id: string;
  label: string;
  search: string;
  gender: string;
  city: string;
  sortBy: 'code' | 'name' | 'created_at' | 'date_of_birth' | 'city';
  sortDir: 'asc' | 'desc';
}

const THEME_STORAGE_KEY = 'vitalsphere_theme';

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage access failures
  }
  return 'dark';
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

interface UiState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  commandPaletteOpen: boolean;
  toasts: ToastItem[];
  savedFilters: SavedPatientFilter[];
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => string;
  removeToast: (id: string) => void;
  savePatientFilter: (filter: Omit<SavedPatientFilter, 'id'>) => void;
  deleteSavedFilter: (id: string) => void;
}

const initialTheme = readInitialTheme();
applyThemeToDocument(initialTheme);

export const useUiStore = create<UiState>((set) => ({
  theme: initialTheme,
  sidebarCollapsed: false,
  mobileNavOpen: false,
  commandPaletteOpen: false,
  toasts: [],
  savedFilters: [],

  setTheme: (theme) => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access failures
    }
    set({ theme });
  },

  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage access failures
      }
      return { theme: next };
    }),

  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { ...toast, id }],
    }));
    window.setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, toast.actionLabel ? 7000 : 4500);
    return id;
  },

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  savePatientFilter: (filter) =>
    set((state) => ({
      savedFilters: [
        ...state.savedFilters,
        { ...filter, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
      ],
    })),

  deleteSavedFilter: (id) =>
    set((state) => ({
      savedFilters: state.savedFilters.filter((item) => item.id !== id),
    })),
}));

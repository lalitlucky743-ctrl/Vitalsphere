import { create } from 'zustand';
import type { UserProfile } from '../../shared/types/api';

/**
 * Registration & login gate is disabled by default for direct workspace access.
 * Set VITE_AUTH_REQUIRED=true to re-enable login/registration protection.
 */
export const AUTH_REQUIRED = import.meta.env.VITE_AUTH_REQUIRED === 'true';

export const OPEN_WORKSPACE_USER: UserProfile = {
  id: 'open-workspace',
  clinic_id: 'open-clinic',
  name: 'Clinic Workspace',
  email: 'workspace@vitalsphere.local',
  role: 'admin',
  is_active: true,
  created_at: new Date().toISOString(),
  clinic: {
    id: 'open-clinic',
    name: 'VitalSphere Clinic Workspace',
    created_at: new Date().toISOString(),
  },
};

interface AuthState {
  accessToken: string | null;
  user: UserProfile | null;
  isBootstrapping: boolean;
  sessionExpired: boolean;
  backendReachable: boolean;
  setSession: (accessToken: string, user: UserProfile) => void;
  setUser: (user: UserProfile) => void;
  clearSession: (expired?: boolean) => void;
  setBootstrapping: (bootstrapping: boolean) => void;
  setBackendReachable: (reachable: boolean) => void;
}

/**
 * Auth state is held strictly in JS memory (never localStorage or sessionStorage).
 * Refresh tokens are managed exclusively via HttpOnly cookies by the FastAPI backend.
 */
export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: AUTH_REQUIRED ? null : OPEN_WORKSPACE_USER,
  isBootstrapping: AUTH_REQUIRED,
  sessionExpired: false,
  backendReachable: true,

  setSession: (accessToken, user) =>
    set({
      accessToken,
      user,
      sessionExpired: false,
      backendReachable: true,
    }),

  setUser: (user) => set({ user }),

  clearSession: (expired = false) =>
    set({
      accessToken: null,
      user: AUTH_REQUIRED ? null : OPEN_WORKSPACE_USER,
      sessionExpired: AUTH_REQUIRED ? expired : false,
    }),

  setBootstrapping: (isBootstrapping) => set({ isBootstrapping }),
  setBackendReachable: (backendReachable) => set({ backendReachable }),
}));

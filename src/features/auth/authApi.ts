import { apiRequest, refreshAccessToken } from '../../shared/lib/apiClient';
import type { AuthTokenResponse, HealthStatus, UserProfile } from '../../shared/types/api';
import { AUTH_REQUIRED, OPEN_WORKSPACE_USER, useAuthStore } from './authStore';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterClinicPayload {
  clinic_name: string;
  admin_name: string;
  email: string;
  password: string;
}

export async function login(payload: LoginPayload): Promise<AuthTokenResponse> {
  const res = await apiRequest<AuthTokenResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
  useAuthStore.getState().setSession(res.access_token, res.user);
  return res;
}

export async function registerClinic(
  payload: RegisterClinicPayload
): Promise<AuthTokenResponse> {
  const res = await apiRequest<AuthTokenResponse>('/auth/register-clinic', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
  useAuthStore.getState().setSession(res.access_token, res.user);
  return res;
}

export async function logout(): Promise<void> {
  if (!AUTH_REQUIRED) {
    useAuthStore.getState().setUser(OPEN_WORKSPACE_USER);
    return;
  }
  try {
    await apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    });
  } finally {
    useAuthStore.getState().clearSession(false);
  }
}

export async function fetchCurrentUser(): Promise<UserProfile> {
  const user = await apiRequest<UserProfile>('/auth/me', { skipAuthRefresh: !AUTH_REQUIRED });
  useAuthStore.getState().setUser(user);
  return user;
}

export async function bootstrapAuthSession(): Promise<void> {
  const store = useAuthStore.getState();
  if (!AUTH_REQUIRED) {
    store.setBootstrapping(false);
    try {
      const workspaceUser = await apiRequest<UserProfile>('/auth/me', { skipAuthRefresh: true });
      store.setUser(workspaceUser);
    } catch {
      store.setUser(OPEN_WORKSPACE_USER);
    }
    return;
  }

  store.setBootstrapping(true);
  try {
    await refreshAccessToken();
  } finally {
    store.setBootstrapping(false);
  }
}

export async function checkApiHealth(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>('/health', { skipAuthRefresh: true });
}

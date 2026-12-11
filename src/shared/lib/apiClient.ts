import { AUTH_REQUIRED, useAuthStore } from '../../features/auth/authStore';
import type { ApiErrorPayload, AuthTokenResponse } from '../types/api';
import { ApiError } from './apiError';
import { handleDemoRequest } from './demoStore';

export { ApiError };

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

/**
 * By default, runs against the hardcoded in-memory demo dataset so the app
 * works with zero backend/database setup. Set VITE_USE_API=true to use FastAPI + DB.
 */
export const USE_DEMO_DATA = import.meta.env.VITE_USE_API !== 'true';

let inFlightRefresh: Promise<string | null> | null = null;

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const json = (await response.json()) as Partial<ApiErrorPayload>;
      if (json.error) {
        return new ApiError(
          response.status,
          json.error.code,
          json.error.message,
          json.error.details || []
        );
      }
    } catch {
      // Fall through to generic status error
    }
  }

  if (response.status === 502 || response.status === 503 || response.status === 504) {
    useAuthStore.getState().setBackendReachable(false);
    return new ApiError(
      response.status,
      'BACKEND_UNAVAILABLE',
      'Backend API is currently unavailable. Verify that the FastAPI server is running.'
    );
  }

  return new ApiError(
    response.status,
    'HTTP_ERROR',
    `Request failed with status ${response.status}`
  );
}

export async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
      });

      if (!res.ok) {
        if (res.status >= 500) {
          useAuthStore.getState().setBackendReachable(false);
        }
        return null;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        useAuthStore.getState().setBackendReachable(false);
        return null;
      }

      const data = (await res.json()) as AuthTokenResponse;
      useAuthStore.getState().setSession(data.access_token, data.user);
      return data.access_token;
    } catch {
      useAuthStore.getState().setBackendReachable(false);
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRefresh?: boolean;
  responseType?: 'json' | 'text';
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, skipAuthRefresh = false, responseType = 'json', headers, ...rest } = options;

  if (USE_DEMO_DATA && import.meta.env.MODE !== 'test') {
    useAuthStore.getState().setBackendReachable(true);
    return handleDemoRequest<T>(path, {
      method: rest.method,
      body,
      responseType,
    });
  }

  const executeFetch = async (tokenOverride?: string | null): Promise<Response> => {
    const token = tokenOverride ?? useAuthStore.getState().accessToken;
    const mergedHeaders = new Headers(headers);
    if (body !== undefined && !mergedHeaders.has('Content-Type')) {
      mergedHeaders.set('Content-Type', 'application/json');
    }
    if (token) {
      mergedHeaders.set('Authorization', `Bearer ${token}`);
    }
    mergedHeaders.set('X-Requested-With', 'XMLHttpRequest');

    try {
      return await fetch(`${API_BASE}${path}`, {
        ...rest,
        credentials: 'include',
        headers: mergedHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      useAuthStore.getState().setBackendReachable(false);
      throw new ApiError(
        0,
        'BACKEND_UNAVAILABLE',
        'Unable to reach the backend API. Start FastAPI or Docker Compose and try again.'
      );
    }
  };

  let response = await executeFetch();

  if (response.status === 401 && !skipAuthRefresh && AUTH_REQUIRED) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      response = await executeFetch(refreshedToken);
    } else {
      useAuthStore.getState().clearSession(true);
      throw new ApiError(401, 'SESSION_EXPIRED', 'Your session has expired. Please sign in again.');
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  useAuthStore.getState().setBackendReachable(true);

  if (responseType === 'text') {
    return (await response.text()) as T;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    useAuthStore.getState().setBackendReachable(false);
    throw new ApiError(
      502,
      'BACKEND_UNAVAILABLE',
      'Unexpected non-JSON response from API server. Verify FastAPI is running on port 8000.'
    );
  }

  return (await response.json()) as T;
}

export { API_BASE };

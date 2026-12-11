import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { AUTH_REQUIRED, useAuthStore } from '../features/auth/authStore';

describe('Open Workspace Mode & Memory-Only Auth Store', () => {
  it('defaults AUTH_REQUIRED to false when login/registration gate is disabled', () => {
    expect(AUTH_REQUIRED).toBe(false);
    expect(useAuthStore.getState().user?.role).toBe('admin');
  });

  it('never stores access tokens or user objects in localStorage or sessionStorage', () => {
    useAuthStore.getState().setSession('secret-jwt-token', {
      id: 'u-1',
      clinic_id: 'c-1',
      name: 'Dr. Test',
      email: 'test@clinic.org',
      role: 'doctor',
      is_active: true,
      created_at: new Date().toISOString(),
      clinic: {
        id: 'c-1',
        name: 'Test Clinic',
        created_at: new Date().toISOString(),
      },
    });

    expect(window.localStorage.getItem('access_token')).toBeNull();
    expect(window.sessionStorage.getItem('access_token')).toBeNull();
    expect(JSON.stringify(window.localStorage)).not.toContain('secret-jwt-token');
    expect(JSON.stringify(window.sessionStorage)).not.toContain('secret-jwt-token');
  });

  it('renders ProtectedRoute children directly without redirecting to login', () => {
    render(
      <MemoryRouter>
        <ProtectedRoute>
          <div>Workspace Active</div>
        </ProtectedRoute>
      </MemoryRouter>
    );
    expect(screen.getByText('Workspace Active')).toBeInTheDocument();
  });
});

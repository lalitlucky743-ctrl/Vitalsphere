import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PatientsPage } from '../features/patients/PatientsPage';

describe('PatientsPage Server-Driven Directory', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches clinic patients from /api/v1/patients and renders server rows', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: 'pat-1',
              clinic_id: 'c-1',
              code: 'P001',
              name: 'Asha Mehta',
              gender: 'female',
              date_of_birth: '1991-04-12',
              age: 35,
              city: 'Pune',
              phone: '+91-9876543210',
              height_m: 1.65,
              weight_kg: 62,
              bmi: 22.8,
              emergency_contact: null,
              created_at: '2026-12-01T10:00:00Z',
              updated_at: '2026-12-01T10:00:00Z',
              deleted_at: null,
            },
          ],
          meta: { page: 1, page_size: 12, total: 1, total_pages: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <PatientsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Asha Mehta')).toBeInTheDocument();
    });
    expect(screen.getByText('P001')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalled();

    // Open Register New Patient Drawer
    fireEvent.click(screen.getByRole('button', { name: /add patient/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /register new patient/i })).toBeInTheDocument();
    });
  });
});

import { describe, expect, it } from 'vitest';
import { handleDemoRequest } from '../shared/lib/demoStore';
import type {
  AnalyticsOverview,
  Appointment,
  HealthStatus,
  PaginatedResponse,
  Patient,
  VitalReading,
} from '../shared/types/api';

describe('In-Memory Demo Store (Zero-Backend Mode)', () => {
  it('returns demo health status and pre-populated clinic patients', async () => {
    const health = await handleDemoRequest<HealthStatus>('/health');
    expect(health.status).toBe('demo');

    const patients = await handleDemoRequest<PaginatedResponse<Patient>>('/patients?page=1&page_size=20');
    expect(patients.items.length).toBeGreaterThanOrEqual(10);
    expect(patients.meta.total).toBeGreaterThanOrEqual(10);
  });

  it('supports patient creation, vitals recording, soft-delete, restore, and analytics updates', async () => {
    const before = await handleDemoRequest<AnalyticsOverview>('/analytics/overview');

    const created = await handleDemoRequest<Patient>('/patients', {
      method: 'POST',
      body: {
        name: 'Test Demo Patient',
        gender: 'female',
        date_of_birth: '1994-05-10',
        city: 'Jaipur',
        phone: '+91 98000 12345',
        height_m: 1.65,
        weight_kg: 60,
      },
    });
    expect(created.code).toMatch(/^P\d+/);
    expect(created.bmi).toBeCloseTo(22.04, 1);

    const vital = await handleDemoRequest<VitalReading>(`/patients/${created.id}/vitals`, {
      method: 'POST',
      body: {
        systolic: 118,
        diastolic: 76,
        heart_rate: 71,
        weight_kg: 61,
      },
    });
    expect(vital.heart_rate).toBe(71);

    const after = await handleDemoRequest<AnalyticsOverview>('/analytics/overview');
    expect(after.total_patients).toBe(before.total_patients + 1);
    expect(after.total_vitals_readings).toBe(before.total_vitals_readings + 1);

    await handleDemoRequest(`/patients/${created.id}`, { method: 'DELETE' });
    const afterDelete = await handleDemoRequest<AnalyticsOverview>('/analytics/overview');
    expect(afterDelete.total_patients).toBe(before.total_patients);

    await handleDemoRequest(`/patients/${created.id}/restore`, { method: 'POST' });
    const afterRestore = await handleDemoRequest<AnalyticsOverview>('/analytics/overview');
    expect(afterRestore.total_patients).toBe(before.total_patients + 1);
  });

  it('detects overlapping doctor appointment conflicts cleanly', async () => {
    const appts = await handleDemoRequest<PaginatedResponse<Appointment>>('/appointments');
    const existing = appts.items.find((a) => a.status !== 'cancelled');
    expect(existing).toBeTruthy();

    await expect(
      handleDemoRequest('/appointments', {
        method: 'POST',
        body: {
          patient_id: existing!.patient_id,
          doctor_id: existing!.doctor_id,
          start_time: existing!.start_time,
          end_time: existing!.end_time,
          reason: 'Conflict test',
        },
      })
    ).rejects.toThrow(/overlapping/i);
  });
});

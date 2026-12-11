import { apiRequest } from '../../shared/lib/apiClient';
import type {
  Appointment,
  AppointmentCreateInput,
  AppointmentStatus,
  AppointmentUpdateInput,
  DoctorSummary,
  PaginatedResponse,
} from '../../shared/types/api';

export interface AppointmentQueryParams {
  start_from?: string;
  end_to?: string;
  doctor_id?: string;
  patient_id?: string;
  status?: AppointmentStatus;
  page?: number;
  page_size?: number;
}

export async function listClinicDoctors(): Promise<DoctorSummary[]> {
  return apiRequest<DoctorSummary[]>('/appointments/doctors');
}

export async function listAppointments(
  params: AppointmentQueryParams = {}
): Promise<PaginatedResponse<Appointment>> {
  const qs = new URLSearchParams();
  if (params.start_from) qs.set('start_from', params.start_from);
  if (params.end_to) qs.set('end_to', params.end_to);
  if (params.doctor_id) qs.set('doctor_id', params.doctor_id);
  if (params.patient_id) qs.set('patient_id', params.patient_id);
  if (params.status) qs.set('status', params.status);
  if (params.page) qs.set('page', String(params.page));
  if (params.page_size) qs.set('page_size', String(params.page_size));
  const query = qs.toString();
  return apiRequest<PaginatedResponse<Appointment>>(
    `/appointments${query ? `?${query}` : ''}`
  );
}

export async function createAppointment(
  payload: AppointmentCreateInput
): Promise<Appointment> {
  return apiRequest<Appointment>('/appointments', {
    method: 'POST',
    body: payload,
  });
}

export async function updateAppointment(
  appointmentId: string,
  payload: AppointmentUpdateInput
): Promise<Appointment> {
  return apiRequest<Appointment>(
    `/appointments/${encodeURIComponent(appointmentId)}`,
    { method: 'PUT', body: payload }
  );
}

export async function deleteAppointment(
  appointmentId: string
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/appointments/${encodeURIComponent(appointmentId)}`,
    { method: 'DELETE' }
  );
}

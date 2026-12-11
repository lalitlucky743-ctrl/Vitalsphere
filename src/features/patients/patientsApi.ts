import { apiRequest } from '../../shared/lib/apiClient';
import type {
  PaginatedResponse,
  Patient,
  PatientCreateInput,
  PatientUpdateInput,
} from '../../shared/types/api';

export interface PatientListParams {
  search?: string;
  gender?: string;
  city?: string;
  sort_by?: 'code' | 'name' | 'created_at' | 'date_of_birth' | 'city';
  sort_dir?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

function buildQueryString(params: PatientListParams): string {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.gender?.trim()) qs.set('gender', params.gender.trim());
  if (params.city?.trim()) qs.set('city', params.city.trim());
  if (params.sort_by) qs.set('sort_by', params.sort_by);
  if (params.sort_dir) qs.set('sort_dir', params.sort_dir);
  if (params.page) qs.set('page', String(params.page));
  if (params.page_size) qs.set('page_size', String(params.page_size));
  const raw = qs.toString();
  return raw ? `?${raw}` : '';
}

export async function listPatients(
  params: PatientListParams = {}
): Promise<PaginatedResponse<Patient>> {
  return apiRequest<PaginatedResponse<Patient>>(`/patients${buildQueryString(params)}`);
}

export async function getPatient(patientId: string): Promise<Patient> {
  return apiRequest<Patient>(`/patients/${encodeURIComponent(patientId)}`);
}

export async function createPatient(payload: PatientCreateInput): Promise<Patient> {
  return apiRequest<Patient>('/patients', {
    method: 'POST',
    body: payload,
  });
}

export async function updatePatient(
  patientId: string,
  payload: PatientUpdateInput
): Promise<Patient> {
  return apiRequest<Patient>(`/patients/${encodeURIComponent(patientId)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function deletePatient(patientId: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/patients/${encodeURIComponent(patientId)}`, {
    method: 'DELETE',
  });
}

export async function restorePatient(patientId: string): Promise<Patient> {
  return apiRequest<Patient>(`/patients/${encodeURIComponent(patientId)}/restore`, {
    method: 'POST',
  });
}

export async function downloadPatientsCsv(params: PatientListParams = {}): Promise<void> {
  const csvText = await apiRequest<string>(
    `/patients/export.csv${buildQueryString({
      search: params.search,
      gender: params.gender,
      city: params.city,
      sort_by: params.sort_by ?? 'code',
      sort_dir: params.sort_dir ?? 'asc',
    })}`,
    { responseType: 'text' }
  );

  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'patients.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

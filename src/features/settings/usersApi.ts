import { apiRequest } from '../../shared/lib/apiClient';
import type { ClinicUser, PaginatedResponse, UserRole } from '../../shared/types/api';

export interface CreateClinicUserPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UpdateClinicUserPayload {
  name?: string;
  role?: UserRole;
  is_active?: boolean;
}

export async function listClinicUsers(
  page = 1,
  pageSize = 25
): Promise<PaginatedResponse<ClinicUser>> {
  return apiRequest<PaginatedResponse<ClinicUser>>(
    `/users?page=${page}&page_size=${pageSize}`
  );
}

export async function createClinicUser(
  payload: CreateClinicUserPayload
): Promise<ClinicUser> {
  return apiRequest<ClinicUser>('/users', {
    method: 'POST',
    body: payload,
  });
}

export async function updateClinicUser(
  userId: string,
  payload: UpdateClinicUserPayload
): Promise<ClinicUser> {
  return apiRequest<ClinicUser>(`/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    body: payload,
  });
}

import { apiRequest } from '../../shared/lib/apiClient';
import type { AuditLogEntry, PaginatedResponse } from '../../shared/types/api';

export interface AuditLogQueryParams {
  entity?: string;
  entity_id?: string;
  action?: string;
  page?: number;
  page_size?: number;
}

export async function listAuditLogs(
  params: AuditLogQueryParams = {}
): Promise<PaginatedResponse<AuditLogEntry>> {
  const qs = new URLSearchParams();
  if (params.entity) qs.set('entity', params.entity);
  if (params.entity_id) qs.set('entity_id', params.entity_id);
  if (params.action) qs.set('action', params.action);
  if (params.page) qs.set('page', String(params.page));
  if (params.page_size) qs.set('page_size', String(params.page_size));
  const query = qs.toString();
  return apiRequest<PaginatedResponse<AuditLogEntry>>(
    `/audit-logs${query ? `?${query}` : ''}`
  );
}

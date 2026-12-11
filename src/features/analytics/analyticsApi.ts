import { apiRequest } from '../../shared/lib/apiClient';
import type {
  AnalyticsDemographics,
  AnalyticsOverview,
  AnalyticsVitalsTrends,
} from '../../shared/types/api';

export interface AnalyticsFilterParams {
  date_from?: string;
  date_to?: string;
  gender?: string;
  city?: string;
}

function toQuery(params: AnalyticsFilterParams): string {
  const qs = new URLSearchParams();
  if (params.date_from) qs.set('date_from', new Date(params.date_from).toISOString());
  if (params.date_to) {
    const end = new Date(params.date_to);
    end.setHours(23, 59, 59, 999);
    qs.set('date_to', end.toISOString());
  }
  if (params.gender) qs.set('gender', params.gender);
  if (params.city?.trim()) qs.set('city', params.city.trim());
  const raw = qs.toString();
  return raw ? `?${raw}` : '';
}

export async function getAnalyticsOverview(
  params: AnalyticsFilterParams = {}
): Promise<AnalyticsOverview> {
  return apiRequest<AnalyticsOverview>(`/analytics/overview${toQuery(params)}`);
}

export async function getAnalyticsDemographics(
  params: AnalyticsFilterParams = {}
): Promise<AnalyticsDemographics> {
  return apiRequest<AnalyticsDemographics>(`/analytics/demographics${toQuery(params)}`);
}

export async function getAnalyticsVitalsTrends(
  params: AnalyticsFilterParams = {}
): Promise<AnalyticsVitalsTrends> {
  return apiRequest<AnalyticsVitalsTrends>(`/analytics/vitals-trends${toQuery(params)}`);
}

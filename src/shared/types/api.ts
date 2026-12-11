export type UserRole = 'admin' | 'doctor' | 'nurse';

export interface ClinicSummary {
  id: string;
  name: string;
  created_at: string;
}

export interface UserProfile {
  id: string;
  clinic_id: string;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  clinic: ClinicSummary | null;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserProfile;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export type PatientGender = 'male' | 'female' | 'non_binary' | 'other';

export interface Patient {
  id: string;
  clinic_id: string;
  code: string;
  name: string;
  gender: PatientGender;
  date_of_birth: string;
  age: number;
  city: string;
  phone: string;
  height_m: number | null;
  weight_kg: number | null;
  bmi: number | null;
  emergency_contact: EmergencyContact | null;
  created_at: string;
  updated_at: string;
}

export interface PatientCreateInput {
  code?: string | null;
  name: string;
  gender: PatientGender;
  date_of_birth: string;
  city: string;
  phone: string;
  height_m?: number | null;
  weight_kg?: number | null;
  emergency_contact?: EmergencyContact | null;
}

export type PatientUpdateInput = Partial<Omit<PatientCreateInput, 'code'>>;

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
  type?: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
}

export interface ClinicUser {
  id: string;
  clinic_id: string;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface HealthStatus {
  status: string;
  database: string;
}

export interface VitalReading {
  id: string;
  clinic_id: string;
  patient_id: string;
  recorded_by: string | null;
  recorded_at: string;
  systolic: number | null;
  diastolic: number | null;
  heart_rate: number | null;
  cholesterol: number | null;
  blood_sugar: number | null;
  weight_kg: number | null;
}

export interface VitalCreateInput {
  recorded_at?: string;
  systolic?: number | null;
  diastolic?: number | null;
  heart_rate?: number | null;
  cholesterol?: number | null;
  blood_sugar?: number | null;
  weight_kg?: number | null;
}

export type MedicalRecordType = 'allergy' | 'history' | 'medication';

export interface MedicalRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  type: MedicalRecordType;
  title: string;
  notes: string | null;
  started_at: string | null;
  created_at: string;
}

export interface MedicalRecordCreateInput {
  type: MedicalRecordType;
  title: string;
  notes?: string | null;
  started_at?: string | null;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';

export interface DoctorSummary {
  id: string;
  name: string;
  role: UserRole;
}

export interface Appointment {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string;
  patient_name: string;
  patient_code: string;
  doctor_name: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  reason: string;
  notes: string | null;
  created_at: string;
}

export interface AppointmentCreateInput {
  patient_id: string;
  doctor_id: string;
  start_time: string;
  end_time: string;
  reason: string;
  notes?: string | null;
}

export interface AppointmentUpdateInput {
  doctor_id?: string;
  start_time?: string;
  end_time?: string;
  status?: AppointmentStatus;
  reason?: string;
  notes?: string | null;
}

export interface AuditLogEntry {
  id: string;
  clinic_id: string;
  user_id: string | null;
  user_name: string | null;
  user_email: string | null;
  action: string;
  entity: string;
  entity_id: string;
  timestamp: string;
  ip: string | null;
}

export interface LabelCountItem {
  label: string;
  count: number;
}

export interface GrowthPoint {
  period: string;
  count: number;
}

export interface ActivitySummaryItem {
  id: string;
  action: string;
  entity: string;
  timestamp: string;
  actor_name: string | null;
}

export interface AnalyticsOverview {
  disclaimer: string;
  total_patients: number;
  appointments_today: number;
  upcoming_appointments: number;
  total_vitals_readings: number;
  average_bmi: number | null;
  average_heart_rate: number | null;
  patient_growth: GrowthPoint[];
  recent_activity: ActivitySummaryItem[];
}

export interface AnalyticsDemographics {
  disclaimer: string;
  by_gender: LabelCountItem[];
  by_city: LabelCountItem[];
  bmi_distribution: LabelCountItem[];
  age_distribution: LabelCountItem[];
}

export interface VitalsTrendPoint {
  period: string;
  avg_systolic: number | null;
  avg_diastolic: number | null;
  avg_heart_rate: number | null;
  avg_blood_sugar: number | null;
  avg_cholesterol: number | null;
  reading_count: number;
}

export interface AnalyticsVitalsTrends {
  disclaimer: string;
  series: VitalsTrendPoint[];
}


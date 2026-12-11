import { apiRequest } from '../../shared/lib/apiClient';
import type {
  MedicalRecord,
  MedicalRecordCreateInput,
  MedicalRecordType,
  VitalCreateInput,
  VitalReading,
} from '../../shared/types/api';

export async function listPatientVitals(patientId: string): Promise<VitalReading[]> {
  return apiRequest<VitalReading[]>(
    `/patients/${encodeURIComponent(patientId)}/vitals`
  );
}

export async function createPatientVital(
  patientId: string,
  payload: VitalCreateInput
): Promise<VitalReading> {
  return apiRequest<VitalReading>(
    `/patients/${encodeURIComponent(patientId)}/vitals`,
    { method: 'POST', body: payload }
  );
}

export async function listPatientRecords(
  patientId: string,
  type?: MedicalRecordType
): Promise<MedicalRecord[]> {
  const qs = type ? `?type=${encodeURIComponent(type)}` : '';
  return apiRequest<MedicalRecord[]>(
    `/patients/${encodeURIComponent(patientId)}/records${qs}`
  );
}

export async function createPatientRecord(
  patientId: string,
  payload: MedicalRecordCreateInput
): Promise<MedicalRecord> {
  return apiRequest<MedicalRecord>(
    `/patients/${encodeURIComponent(patientId)}/records`,
    { method: 'POST', body: payload }
  );
}

export async function deletePatientRecord(
  patientId: string,
  recordId: string
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/patients/${encodeURIComponent(patientId)}/records/${encodeURIComponent(recordId)}`,
    { method: 'DELETE' }
  );
}

import { OPEN_WORKSPACE_USER } from '../../features/auth/authStore';
import { ApiError } from './apiError';
import type {
  AnalyticsDemographics,
  AnalyticsOverview,
  AnalyticsVitalsTrends,
  Appointment,
  AppointmentCreateInput,
  AppointmentStatus,
  AppointmentUpdateInput,
  AuditLogEntry,
  ClinicUser,
  DoctorSummary,
  HealthStatus,
  MedicalRecord,
  MedicalRecordCreateInput,
  MedicalRecordType,
  PaginatedResponse,
  Patient,
  PatientCreateInput,
  PatientGender,
  PatientUpdateInput,
  UserProfile,
  UserRole,
  VitalCreateInput,
  VitalReading,
} from '../types/api';

const CLINIC_ID = 'clinic-demo-001';
const CLINIC_NAME = 'VitalSphere Demo Clinic';

interface InternalPatient extends Patient {
  deleted_at: string | null;
}

const now = new Date();
const isoDaysAgo = (days: number, hour = 10, minute = 0): string => {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};
const isoTodayAt = (hour: number, minute = 0): string => {
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};
const isoDaysAhead = (days: number, hour: number, minute = 0): string => {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

function calcAge(dobStr: string): number {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return 0;
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

function calcBmi(heightM: number | null, weightKg: number | null): number | null {
  if (!heightM || !weightKg || heightM <= 0) return null;
  return Number((weightKg / (heightM * heightM)).toFixed(2));
}

function nextId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
}

function createInitialState() {
  const staff: ClinicUser[] = [
    {
      id: 'usr-admin-1',
      clinic_id: CLINIC_ID,
      name: 'Dr. Kavya Nair',
      email: 'kavya.nair@vitalsphere.local',
      role: 'admin',
      is_active: true,
      created_at: isoDaysAgo(180),
    },
    {
      id: 'usr-doc-1',
      clinic_id: CLINIC_ID,
      name: 'Dr. Arjun Verma',
      email: 'arjun.verma@vitalsphere.local',
      role: 'doctor',
      is_active: true,
      created_at: isoDaysAgo(150),
    },
    {
      id: 'usr-doc-2',
      clinic_id: CLINIC_ID,
      name: 'Dr. Meera Joshi',
      email: 'meera.joshi@vitalsphere.local',
      role: 'doctor',
      is_active: true,
      created_at: isoDaysAgo(120),
    },
    {
      id: 'usr-nurse-1',
      clinic_id: CLINIC_ID,
      name: 'Riya Deshmukh',
      email: 'riya.deshmukh@vitalsphere.local',
      role: 'nurse',
      is_active: true,
      created_at: isoDaysAgo(90),
    },
  ];

  const seedPatientsRaw: Array<{
    id: string;
    code: string;
    name: string;
    gender: PatientGender;
    dob: string;
    city: string;
    phone: string;
    h: number;
    w: number;
    daysAgo: number;
    ec: { name: string; relationship: string; phone: string } | null;
  }> = [
    {
      id: 'pat-001',
      code: 'P001',
      name: 'Aarav Sharma',
      gender: 'male',
      dob: '1988-05-14',
      city: 'Mumbai',
      phone: '+91 98201 11201',
      h: 1.76,
      w: 75.5,
      daysAgo: 142,
      ec: { name: 'Neha Sharma', relationship: 'Spouse', phone: '+91 98201 11202' },
    },
    {
      id: 'pat-002',
      code: 'P002',
      name: 'Ananya Iyer',
      gender: 'female',
      dob: '1993-09-22',
      city: 'Bengaluru',
      phone: '+91 98450 22310',
      h: 1.63,
      w: 58.2,
      daysAgo: 128,
      ec: { name: 'Suresh Iyer', relationship: 'Father', phone: '+91 98450 22311' },
    },
    {
      id: 'pat-003',
      code: 'P003',
      name: 'Vikram Malhotra',
      gender: 'male',
      dob: '1974-11-08',
      city: 'Delhi',
      phone: '+91 98111 33409',
      h: 1.74,
      w: 88.4,
      daysAgo: 110,
      ec: { name: 'Pooja Malhotra', relationship: 'Spouse', phone: '+91 98111 33410' },
    },
    {
      id: 'pat-004',
      code: 'P004',
      name: 'Priya Kulkarni',
      gender: 'female',
      dob: '1996-02-19',
      city: 'Pune',
      phone: '+91 97650 44120',
      h: 1.61,
      w: 54.0,
      daysAgo: 95,
      ec: null,
    },
    {
      id: 'pat-005',
      code: 'P005',
      name: 'Siddharth Reddy',
      gender: 'male',
      dob: '1982-07-30',
      city: 'Hyderabad',
      phone: '+91 99490 55870',
      h: 1.8,
      w: 84.0,
      daysAgo: 78,
      ec: { name: 'Lakshmi Reddy', relationship: 'Mother', phone: '+91 99490 55871' },
    },
    {
      id: 'pat-006',
      code: 'P006',
      name: 'Zoya Khan',
      gender: 'female',
      dob: '1990-12-03',
      city: 'Mumbai',
      phone: '+91 98330 66210',
      h: 1.67,
      w: 63.5,
      daysAgo: 62,
      ec: { name: 'Imran Khan', relationship: 'Brother', phone: '+91 98330 66211' },
    },
    {
      id: 'pat-007',
      code: 'P007',
      name: 'Rohan Chatterjee',
      gender: 'male',
      dob: '1965-03-27',
      city: 'Bengaluru',
      phone: '+91 98801 77340',
      h: 1.71,
      w: 79.0,
      daysAgo: 47,
      ec: { name: 'Anjali Chatterjee', relationship: 'Spouse', phone: '+91 98801 77341' },
    },
    {
      id: 'pat-008',
      code: 'P008',
      name: 'Nandini Menon',
      gender: 'female',
      dob: '2001-08-11',
      city: 'Chennai',
      phone: '+91 98400 88123',
      h: 1.59,
      w: 46.5,
      daysAgo: 31,
      ec: { name: 'Rajesh Menon', relationship: 'Father', phone: '+91 98400 88124' },
    },
    {
      id: 'pat-009',
      code: 'P009',
      name: 'Kabir Gill',
      gender: 'non_binary',
      dob: '1995-01-16',
      city: 'Delhi',
      phone: '+91 98180 99450',
      h: 1.73,
      w: 69.2,
      daysAgo: 18,
      ec: null,
    },
    {
      id: 'pat-010',
      code: 'P010',
      name: 'Sneha Patel',
      gender: 'female',
      dob: '1979-10-05',
      city: 'Pune',
      phone: '+91 98220 10540',
      h: 1.62,
      w: 76.8,
      daysAgo: 9,
      ec: { name: 'Dev Patel', relationship: 'Spouse', phone: '+91 98220 10541' },
    },
    {
      id: 'pat-011',
      code: 'P011',
      name: 'Aditya Deshpande',
      gender: 'male',
      dob: '1986-06-25',
      city: 'Mumbai',
      phone: '+91 98212 11900',
      h: 1.78,
      w: 74.0,
      daysAgo: 4,
      ec: null,
    },
    {
      id: 'pat-012',
      code: 'P012',
      name: 'Divya Krishnan',
      gender: 'female',
      dob: '1998-04-09',
      city: 'Hyderabad',
      phone: '+91 98480 12098',
      h: 1.64,
      w: 59.8,
      daysAgo: 1,
      ec: null,
    },
  ];

  const patients: InternalPatient[] = seedPatientsRaw.map((p) => ({
    id: p.id,
    clinic_id: CLINIC_ID,
    code: p.code,
    name: p.name,
    gender: p.gender,
    date_of_birth: p.dob,
    age: calcAge(p.dob),
    city: p.city,
    phone: p.phone,
    height_m: p.h,
    weight_kg: p.w,
    bmi: calcBmi(p.h, p.w),
    emergency_contact: p.ec,
    created_at: isoDaysAgo(p.daysAgo),
    updated_at: isoDaysAgo(Math.max(0, p.daysAgo - 2)),
    deleted_at: null,
  }));

  const vitals: VitalReading[] = [];
  const dayOffsets = [28, 21, 14, 7, 1];
  seedPatientsRaw.forEach((p, idx) => {
    const readingsForPatient = idx < 6 ? 5 : 3;
    for (let i = 0; i < readingsForPatient; i++) {
      const daysBack = dayOffsets[i] ?? i * 5 + 1;
      const baseSys = 114 + ((idx * 7 + i * 3) % 24);
      const baseDia = 72 + ((idx * 5 + i * 2) % 14);
      const baseHr = 64 + ((idx * 6 + i * 3) % 28);
      vitals.push({
        id: `vit-${p.code}-${i + 1}`,
        clinic_id: CLINIC_ID,
        patient_id: p.id,
        recorded_by: staff[idx % 2 === 0 ? 1 : 3].id,
        recorded_at: isoDaysAgo(daysBack, 9 + (i % 6), 15),
        systolic: baseSys,
        diastolic: baseDia,
        heart_rate: baseHr,
        cholesterol: 165 + ((idx * 11 + i * 4) % 45),
        blood_sugar: 88 + ((idx * 9 + i * 3) % 34),
        weight_kg: Number((p.w + (i % 2 === 0 ? 0.3 : -0.2)).toFixed(1)),
      });
    }
  });

  const records: MedicalRecord[] = [
    {
      id: 'rec-001',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-001',
      type: 'allergy',
      title: 'Penicillin sensitivity',
      notes: 'Mild urticaria documented in 2021; avoid beta-lactam antibiotics.',
      started_at: '2021-03-10',
      created_at: isoDaysAgo(60),
    },
    {
      id: 'rec-002',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-001',
      type: 'medication',
      title: 'Vitamin D3 2000 IU',
      notes: 'Once daily oral supplement with breakfast.',
      started_at: '2025-11-01',
      created_at: isoDaysAgo(30),
    },
    {
      id: 'rec-003',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-002',
      type: 'history',
      title: 'Seasonal allergic rhinitis',
      notes: 'Managed conservatively during spring pollen peaks.',
      started_at: '2020-04-15',
      created_at: isoDaysAgo(45),
    },
    {
      id: 'rec-004',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-003',
      type: 'medication',
      title: 'Amlodipine 5 mg',
      notes: 'Morning dose; routine BP tracking every 2 weeks.',
      started_at: '2024-08-12',
      created_at: isoDaysAgo(40),
    },
    {
      id: 'rec-005',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-003',
      type: 'history',
      title: 'Borderline hyperlipidemia',
      notes: 'Dietary counseling and quarterly lipid panel follow-up.',
      started_at: '2024-02-01',
      created_at: isoDaysAgo(38),
    },
    {
      id: 'rec-006',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-005',
      type: 'allergy',
      title: 'Sulfa drug intolerance',
      notes: 'Reported GI upset in prior outpatient visit.',
      started_at: '2019-07-20',
      created_at: isoDaysAgo(20),
    },
  ];

  const appointments: Appointment[] = [
    {
      id: 'apt-001',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-001',
      doctor_id: 'usr-doc-1',
      patient_name: 'Aarav Sharma',
      patient_code: 'P001',
      doctor_name: 'Dr. Arjun Verma',
      start_time: isoTodayAt(9, 30),
      end_time: isoTodayAt(10, 0),
      status: 'completed',
      reason: 'Quarterly vitals review',
      notes: 'BP and resting pulse stable.',
      created_at: isoDaysAgo(4),
    },
    {
      id: 'apt-002',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-002',
      doctor_id: 'usr-doc-2',
      patient_name: 'Ananya Iyer',
      patient_code: 'P002',
      doctor_name: 'Dr. Meera Joshi',
      start_time: isoTodayAt(11, 0),
      end_time: isoTodayAt(11, 30),
      status: 'scheduled',
      reason: 'Annual wellness follow-up',
      notes: 'Review recent lab panel.',
      created_at: isoDaysAgo(3),
    },
    {
      id: 'apt-003',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-003',
      doctor_id: 'usr-doc-1',
      patient_name: 'Vikram Malhotra',
      patient_code: 'P003',
      doctor_name: 'Dr. Arjun Verma',
      start_time: isoTodayAt(15, 0),
      end_time: isoTodayAt(15, 30),
      status: 'scheduled',
      reason: 'Hypertension check-in',
      notes: 'Check morning BP log.',
      created_at: isoDaysAgo(2),
    },
    {
      id: 'apt-004',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-006',
      doctor_id: 'usr-doc-2',
      patient_name: 'Zoya Khan',
      patient_code: 'P006',
      doctor_name: 'Dr. Meera Joshi',
      start_time: isoDaysAhead(1, 10, 30),
      end_time: isoDaysAhead(1, 11, 0),
      status: 'scheduled',
      reason: 'General consultation',
      notes: null,
      created_at: isoDaysAgo(1),
    },
    {
      id: 'apt-005',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-010',
      doctor_id: 'usr-doc-1',
      patient_name: 'Sneha Patel',
      patient_code: 'P010',
      doctor_name: 'Dr. Arjun Verma',
      start_time: isoDaysAhead(2, 14, 0),
      end_time: isoDaysAhead(2, 14, 45),
      status: 'scheduled',
      reason: 'Metabolic & BMI nutrition review',
      notes: null,
      created_at: isoDaysAgo(1),
    },
    {
      id: 'apt-006',
      clinic_id: CLINIC_ID,
      patient_id: 'pat-005',
      doctor_id: 'usr-doc-2',
      patient_name: 'Siddharth Reddy',
      patient_code: 'P005',
      doctor_name: 'Dr. Meera Joshi',
      start_time: isoDaysAgo(2, 16, 0),
      end_time: isoDaysAgo(2, 16, 30),
      status: 'completed',
      reason: 'Routine follow-up',
      notes: 'Completed without complications.',
      created_at: isoDaysAgo(6),
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud-001',
      clinic_id: CLINIC_ID,
      user_id: 'usr-admin-1',
      user_name: 'Dr. Kavya Nair',
      user_email: 'kavya.nair@vitalsphere.local',
      action: 'CREATE',
      entity: 'PATIENT',
      entity_id: 'pat-012',
      timestamp: isoDaysAgo(1, 11, 20),
      ip: '127.0.0.1',
    },
    {
      id: 'aud-002',
      clinic_id: CLINIC_ID,
      user_id: 'usr-nurse-1',
      user_name: 'Riya Deshmukh',
      user_email: 'riya.deshmukh@vitalsphere.local',
      action: 'CREATE',
      entity: 'VITAL',
      entity_id: 'vit-P001-5',
      timestamp: isoDaysAgo(1, 10, 15),
      ip: '127.0.0.1',
    },
    {
      id: 'aud-003',
      clinic_id: CLINIC_ID,
      user_id: 'usr-doc-1',
      user_name: 'Dr. Arjun Verma',
      user_email: 'arjun.verma@vitalsphere.local',
      action: 'UPDATE',
      entity: 'APPOINTMENT',
      entity_id: 'apt-001',
      timestamp: isoTodayAt(10, 2),
      ip: '127.0.0.1',
    },
    {
      id: 'aud-004',
      clinic_id: CLINIC_ID,
      user_id: 'usr-doc-2',
      user_name: 'Dr. Meera Joshi',
      user_email: 'meera.joshi@vitalsphere.local',
      action: 'VIEW',
      entity: 'PATIENT',
      entity_id: 'pat-002',
      timestamp: isoTodayAt(10, 35),
      ip: '127.0.0.1',
    },
  ];

  return { staff, patients, vitals, records, appointments, auditLogs };
}

const demoDb = createInitialState();

function logDemoAudit(action: string, entity: string, entityId: string): void {
  demoDb.auditLogs.unshift({
    id: nextId('aud'),
    clinic_id: CLINIC_ID,
    user_id: OPEN_WORKSPACE_USER.id,
    user_name: OPEN_WORKSPACE_USER.name,
    user_email: OPEN_WORKSPACE_USER.email,
    action,
    entity,
    entity_id: entityId,
    timestamp: new Date().toISOString(),
    ip: '127.0.0.1',
  });
}

function paginate<T>(items: T[], page = 1, pageSize = 20): PaginatedResponse<T> {
  const safePage = Math.max(1, page);
  const safeSize = Math.max(1, pageSize);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    meta: {
      page: safePage,
      page_size: safeSize,
      total,
      total_pages: totalPages,
    },
  };
}

function safeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function filterPatientsByAnalyticsParams(qs: URLSearchParams): InternalPatient[] {
  const dateFrom = qs.get('date_from');
  const dateTo = qs.get('date_to');
  const gender = qs.get('gender');
  const city = qs.get('city')?.trim().toLowerCase();

  const fromMs = dateFrom ? new Date(dateFrom).getTime() : null;
  const toMs = dateTo ? new Date(dateTo).getTime() : null;

  return demoDb.patients.filter((p) => {
    if (p.deleted_at) return false;
    if (gender && p.gender !== gender) return false;
    if (city && !p.city.toLowerCase().includes(city)) return false;
    const createdMs = new Date(p.created_at).getTime();
    if (fromMs && !Number.isNaN(fromMs) && createdMs < fromMs) return false;
    if (toMs && !Number.isNaN(toMs) && createdMs > toMs) return false;
    return true;
  });
}

export async function handleDemoRequest<T>(
  rawPath: string,
  options: { method?: string; body?: unknown; responseType?: 'json' | 'text' } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const [pathname, queryStr = ''] = rawPath.split('?');
  const qs = new URLSearchParams(queryStr);
  const body = options.body as Record<string, unknown> | undefined;

  // Health
  if (pathname === '/health' && method === 'GET') {
    const res: HealthStatus = { status: 'demo', database: 'in-memory-hardcoded' };
    return res as T;
  }

  // Auth workspace profile
  if (pathname === '/auth/me' && method === 'GET') {
    const profile: UserProfile = {
      ...OPEN_WORKSPACE_USER,
      name: 'Dr. Kavya Nair',
      email: 'kavya.nair@vitalsphere.local',
      clinic: {
        id: CLINIC_ID,
        name: CLINIC_NAME,
        created_at: isoDaysAgo(180),
      },
    };
    return profile as T;
  }

  // Patients CSV export
  if (pathname === '/patients/export.csv' && method === 'GET') {
    const list = await handleDemoRequest<PaginatedResponse<Patient>>(
      `/patients?${new URLSearchParams({
        search: qs.get('search') || '',
        gender: qs.get('gender') || '',
        city: qs.get('city') || '',
        sort_by: qs.get('sort_by') || 'code',
        sort_dir: qs.get('sort_dir') || 'asc',
        page: '1',
        page_size: '500',
      }).toString()}`
    );
    logDemoAudit('EXPORT', 'PATIENT', 'CSV');
    const header = 'Code,Name,Gender,Date of Birth,Age,City,Phone,Height (m),Weight (kg),BMI';
    const rows = list.items.map((p) =>
      [
        p.code,
        p.name,
        p.gender,
        p.date_of_birth,
        p.age,
        p.city,
        p.phone,
        p.height_m ?? '',
        p.weight_kg ?? '',
        p.bmi ?? '',
      ]
        .map(safeCsvCell)
        .join(',')
    );
    return [header, ...rows].join('\n') as T;
  }

  // Patients list / create
  if (pathname === '/patients' && method === 'GET') {
    const search = (qs.get('search') || '').trim().toLowerCase();
    const gender = qs.get('gender') || '';
    const city = (qs.get('city') || '').trim().toLowerCase();
    const sortBy = qs.get('sort_by') || 'code';
    const sortDir = qs.get('sort_dir') === 'desc' ? -1 : 1;
    const page = Number(qs.get('page') || 1);
    const pageSize = Number(qs.get('page_size') || 12);

    const filtered = demoDb.patients.filter((p) => {
      if (p.deleted_at) return false;
      if (gender && p.gender !== gender) return false;
      if (city && !p.city.toLowerCase().includes(city)) return false;
      if (search) {
        const hay = `${p.code} ${p.name} ${p.city} ${p.phone}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const av =
        sortBy === 'name'
          ? a.name
          : sortBy === 'city'
            ? a.city
            : sortBy === 'created_at'
              ? a.created_at
              : sortBy === 'date_of_birth'
                ? a.date_of_birth
                : a.code;
      const bv =
        sortBy === 'name'
          ? b.name
          : sortBy === 'city'
            ? b.city
            : sortBy === 'created_at'
              ? b.created_at
              : sortBy === 'date_of_birth'
                ? b.date_of_birth
                : b.code;
      return av.localeCompare(bv) * sortDir;
    });

    return paginate<Patient>(filtered, page, pageSize) as T;
  }

  if (pathname === '/patients' && method === 'POST') {
    const payload = body as unknown as PatientCreateInput;
    const nextNum = demoDb.patients.length + 1;
    const assignedCode =
      payload.code?.trim().toUpperCase() || `P${String(nextNum).padStart(3, '0')}`;

    if (demoDb.patients.some((p) => !p.deleted_at && p.code === assignedCode)) {
      throw new ApiError(409, 'PATIENT_CODE_EXISTS', `Patient code ${assignedCode} already exists.`);
    }

    const h = payload.height_m ?? null;
    const w = payload.weight_kg ?? null;
    const created: InternalPatient = {
      id: nextId('pat'),
      clinic_id: CLINIC_ID,
      code: assignedCode,
      name: payload.name,
      gender: payload.gender,
      date_of_birth: payload.date_of_birth,
      age: calcAge(payload.date_of_birth),
      city: payload.city,
      phone: payload.phone,
      height_m: h,
      weight_kg: w,
      bmi: calcBmi(h, w),
      emergency_contact: payload.emergency_contact ?? null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };
    demoDb.patients.unshift(created);
    logDemoAudit('CREATE', 'PATIENT', created.id);
    return created as T;
  }

  // Patient detail / update / soft-delete / restore / vitals / records
  const patientRestoreMatch = pathname.match(/^\/patients\/([^/]+)\/restore$/);
  if (patientRestoreMatch && method === 'POST') {
    const id = decodeURIComponent(patientRestoreMatch[1]);
    const found = demoDb.patients.find((p) => p.id === id);
    if (!found) throw new ApiError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');
    found.deleted_at = null;
    found.updated_at = new Date().toISOString();
    logDemoAudit('RESTORE', 'PATIENT', found.id);
    return found as T;
  }

  const patientVitalsMatch = pathname.match(/^\/patients\/([^/]+)\/vitals$/);
  if (patientVitalsMatch) {
    const patientId = decodeURIComponent(patientVitalsMatch[1]);
    const patient = demoDb.patients.find((p) => p.id === patientId && !p.deleted_at);
    if (!patient) throw new ApiError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    if (method === 'GET') {
      const items = demoDb.vitals
        .filter((v) => v.patient_id === patientId)
        .sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime());
      return items as T;
    }
    if (method === 'POST') {
      const payload = body as unknown as VitalCreateInput;
      const reading: VitalReading = {
        id: nextId('vit'),
        clinic_id: CLINIC_ID,
        patient_id: patientId,
        recorded_by: OPEN_WORKSPACE_USER.id,
        recorded_at: payload.recorded_at || new Date().toISOString(),
        systolic: payload.systolic ?? null,
        diastolic: payload.diastolic ?? null,
        heart_rate: payload.heart_rate ?? null,
        cholesterol: payload.cholesterol ?? null,
        blood_sugar: payload.blood_sugar ?? null,
        weight_kg: payload.weight_kg ?? null,
      };
      demoDb.vitals.unshift(reading);
      if (reading.weight_kg != null) {
        patient.weight_kg = reading.weight_kg;
        patient.bmi = calcBmi(patient.height_m, patient.weight_kg);
        patient.updated_at = new Date().toISOString();
      }
      logDemoAudit('CREATE', 'VITAL', reading.id);
      return reading as T;
    }
  }

  const patientRecordDeleteMatch = pathname.match(/^\/patients\/([^/]+)\/records\/([^/]+)$/);
  if (patientRecordDeleteMatch && method === 'DELETE') {
    const patientId = decodeURIComponent(patientRecordDeleteMatch[1]);
    const recordId = decodeURIComponent(patientRecordDeleteMatch[2]);
    const idx = demoDb.records.findIndex(
      (r) => r.id === recordId && r.patient_id === patientId
    );
    if (idx === -1) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Medical record not found.');
    demoDb.records.splice(idx, 1);
    logDemoAudit('DELETE', 'MEDICAL_RECORD', recordId);
    return { message: 'Record deleted' } as T;
  }

  const patientRecordsMatch = pathname.match(/^\/patients\/([^/]+)\/records$/);
  if (patientRecordsMatch) {
    const patientId = decodeURIComponent(patientRecordsMatch[1]);
    const patient = demoDb.patients.find((p) => p.id === patientId && !p.deleted_at);
    if (!patient) throw new ApiError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    if (method === 'GET') {
      const typeFilter = qs.get('type') as MedicalRecordType | null;
      const items = demoDb.records
        .filter((r) => r.patient_id === patientId && (!typeFilter || r.type === typeFilter))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return items as T;
    }
    if (method === 'POST') {
      const payload = body as unknown as MedicalRecordCreateInput;
      const rec: MedicalRecord = {
        id: nextId('rec'),
        clinic_id: CLINIC_ID,
        patient_id: patientId,
        type: payload.type,
        title: payload.title,
        notes: payload.notes ?? null,
        started_at: payload.started_at ?? null,
        created_at: new Date().toISOString(),
      };
      demoDb.records.unshift(rec);
      logDemoAudit('CREATE', 'MEDICAL_RECORD', rec.id);
      return rec as T;
    }
  }

  const patientMatch = pathname.match(/^\/patients\/([^/]+)$/);
  if (patientMatch) {
    const id = decodeURIComponent(patientMatch[1]);
    const patient = demoDb.patients.find((p) => p.id === id && !p.deleted_at);
    if (!patient) throw new ApiError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    if (method === 'GET') {
      return patient as T;
    }
    if (method === 'PUT') {
      const payload = body as unknown as PatientUpdateInput;
      if (payload.name !== undefined) patient.name = payload.name;
      if (payload.gender !== undefined) patient.gender = payload.gender;
      if (payload.date_of_birth !== undefined) {
        patient.date_of_birth = payload.date_of_birth;
        patient.age = calcAge(payload.date_of_birth);
      }
      if (payload.city !== undefined) patient.city = payload.city;
      if (payload.phone !== undefined) patient.phone = payload.phone;
      if (payload.height_m !== undefined) patient.height_m = payload.height_m;
      if (payload.weight_kg !== undefined) patient.weight_kg = payload.weight_kg;
      if (payload.emergency_contact !== undefined) {
        patient.emergency_contact = payload.emergency_contact;
      }
      patient.bmi = calcBmi(patient.height_m, patient.weight_kg);
      patient.updated_at = new Date().toISOString();
      logDemoAudit('UPDATE', 'PATIENT', patient.id);
      return patient as T;
    }
    if (method === 'DELETE') {
      patient.deleted_at = new Date().toISOString();
      logDemoAudit('DELETE', 'PATIENT', patient.id);
      return { message: 'Patient archived' } as T;
    }
  }

  // Appointments
  if (pathname === '/appointments/doctors' && method === 'GET') {
    const doctors: DoctorSummary[] = demoDb.staff
      .filter((u) => u.is_active && (u.role === 'doctor' || u.role === 'admin'))
      .map((u) => ({ id: u.id, name: u.name, role: u.role }));
    return doctors as T;
  }

  if (pathname === '/appointments' && method === 'GET') {
    const startFrom = qs.get('start_from');
    const endTo = qs.get('end_to');
    const doctorId = qs.get('doctor_id');
    const patientId = qs.get('patient_id');
    const status = qs.get('status') as AppointmentStatus | null;
    const page = Number(qs.get('page') || 1);
    const pageSize = Number(qs.get('page_size') || 50);

    const fromMs = startFrom ? new Date(startFrom).getTime() : null;
    const toMs = endTo ? new Date(endTo).getTime() : null;

    const items = demoDb.appointments
      .filter((apt) => {
        if (doctorId && apt.doctor_id !== doctorId) return false;
        if (patientId && apt.patient_id !== patientId) return false;
        if (status && apt.status !== status) return false;
        const st = new Date(apt.start_time).getTime();
        if (fromMs && !Number.isNaN(fromMs) && st < fromMs) return false;
        if (toMs && !Number.isNaN(toMs) && st > toMs) return false;
        return true;
      })
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

    return paginate<Appointment>(items, page, pageSize) as T;
  }

  if (pathname === '/appointments' && method === 'POST') {
    const payload = body as unknown as AppointmentCreateInput;
    const patient = demoDb.patients.find((p) => p.id === payload.patient_id && !p.deleted_at);
    const doctor = demoDb.staff.find((u) => u.id === payload.doctor_id);
    if (!patient) throw new ApiError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');
    if (!doctor) throw new ApiError(404, 'DOCTOR_NOT_FOUND', 'Doctor not found.');

    const startMs = new Date(payload.start_time).getTime();
    const endMs = new Date(payload.end_time).getTime();
    if (endMs <= startMs) {
      throw new ApiError(400, 'INVALID_TIME_RANGE', 'End time must be after start time.');
    }

    const conflict = demoDb.appointments.some(
      (a) =>
        a.doctor_id === payload.doctor_id &&
        a.status !== 'cancelled' &&
        new Date(a.start_time).getTime() < endMs &&
        new Date(a.end_time).getTime() > startMs
    );
    if (conflict) {
      throw new ApiError(
        409,
        'APPOINTMENT_CONFLICT',
        `${doctor.name} already has a scheduled visit overlapping that time window.`
      );
    }

    const created: Appointment = {
      id: nextId('apt'),
      clinic_id: CLINIC_ID,
      patient_id: patient.id,
      doctor_id: doctor.id,
      patient_name: patient.name,
      patient_code: patient.code,
      doctor_name: doctor.name,
      start_time: payload.start_time,
      end_time: payload.end_time,
      status: 'scheduled',
      reason: payload.reason,
      notes: payload.notes ?? null,
      created_at: new Date().toISOString(),
    };
    demoDb.appointments.push(created);
    logDemoAudit('CREATE', 'APPOINTMENT', created.id);
    return created as T;
  }

  const apptMatch = pathname.match(/^\/appointments\/([^/]+)$/);
  if (apptMatch) {
    const id = decodeURIComponent(apptMatch[1]);
    const idx = demoDb.appointments.findIndex((a) => a.id === id);
    if (idx === -1) throw new ApiError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');
    const existing = demoDb.appointments[idx];

    if (method === 'PUT') {
      const payload = body as unknown as AppointmentUpdateInput;
      const nextDoctorId = payload.doctor_id ?? existing.doctor_id;
      const nextStart = payload.start_time ?? existing.start_time;
      const nextEnd = payload.end_time ?? existing.end_time;
      const nextStatus = payload.status ?? existing.status;

      const startMs = new Date(nextStart).getTime();
      const endMs = new Date(nextEnd).getTime();
      if (endMs <= startMs) {
        throw new ApiError(400, 'INVALID_TIME_RANGE', 'End time must be after start time.');
      }

      if (nextStatus !== 'cancelled') {
        const conflict = demoDb.appointments.some(
          (a) =>
            a.id !== existing.id &&
            a.doctor_id === nextDoctorId &&
            a.status !== 'cancelled' &&
            new Date(a.start_time).getTime() < endMs &&
            new Date(a.end_time).getTime() > startMs
        );
        if (conflict) {
          throw new ApiError(
            409,
            'APPOINTMENT_CONFLICT',
            'Selected doctor already has a conflicting appointment.'
          );
        }
      }

      const doctor = demoDb.staff.find((u) => u.id === nextDoctorId);
      existing.doctor_id = nextDoctorId;
      if (doctor) existing.doctor_name = doctor.name;
      existing.start_time = nextStart;
      existing.end_time = nextEnd;
      existing.status = nextStatus;
      if (payload.reason !== undefined) existing.reason = payload.reason;
      if (payload.notes !== undefined) existing.notes = payload.notes;
      logDemoAudit('UPDATE', 'APPOINTMENT', existing.id);
      return existing as T;
    }

    if (method === 'DELETE') {
      demoDb.appointments.splice(idx, 1);
      logDemoAudit('DELETE', 'APPOINTMENT', id);
      return { message: 'Appointment deleted' } as T;
    }
  }

  // Analytics computed dynamically from demoDb
  if (pathname === '/analytics/overview' && method === 'GET') {
    const patients = filterPatientsByAnalyticsParams(qs);
    const patientIds = new Set(patients.map((p) => p.id));
    const matchingVitals = demoDb.vitals.filter((v) => patientIds.has(v.patient_id));

    const bmis = patients.map((p) => p.bmi).filter((b): b is number => b != null);
    const avgBmi = bmis.length
      ? Number((bmis.reduce((s, v) => s + v, 0) / bmis.length).toFixed(2))
      : null;

    const hrs = matchingVitals
      .map((v) => v.heart_rate)
      .filter((hr): hr is number => hr != null);
    const avgHr = hrs.length
      ? Number((hrs.reduce((s, v) => s + v, 0) / hrs.length).toFixed(1))
      : null;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    const nowMs = Date.now();

    const appointmentsToday = demoDb.appointments.filter((a) => {
      const t = new Date(a.start_time).getTime();
      return t >= todayStart.getTime() && t < todayEnd.getTime();
    }).length;

    const upcomingAppointments = demoDb.appointments.filter(
      (a) => a.status === 'scheduled' && new Date(a.start_time).getTime() >= nowMs
    ).length;

    const monthCounts = new Map<string, number>();
    for (const p of patients) {
      const period = p.created_at.slice(0, 7);
      monthCounts.set(period, (monthCounts.get(period) ?? 0) + 1);
    }
    const patientGrowth = Array.from(monthCounts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, count]) => ({ period, count }));

    const res: AnalyticsOverview = {
      disclaimer:
        'Population statistics only. Clinic averages and distributions never constitute medical diagnoses.',
      total_patients: patients.length,
      appointments_today: appointmentsToday,
      upcoming_appointments: upcomingAppointments,
      total_vitals_readings: matchingVitals.length,
      average_bmi: avgBmi,
      average_heart_rate: avgHr,
      patient_growth: patientGrowth,
      recent_activity: demoDb.auditLogs.slice(0, 6).map((a) => ({
        id: a.id,
        action: a.action,
        entity: a.entity,
        timestamp: a.timestamp,
        actor_name: a.user_name,
      })),
    };
    return res as T;
  }

  if (pathname === '/analytics/demographics' && method === 'GET') {
    const patients = filterPatientsByAnalyticsParams(qs);
    const countMap = (items: string[]) => {
      const m = new Map<string, number>();
      for (const item of items) m.set(item, (m.get(item) ?? 0) + 1);
      return Array.from(m.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    };

    const bmiBands = new Map<string, number>([
      ['< 18.5', 0],
      ['18.5–24.9', 0],
      ['25.0–29.9', 0],
      ['>= 30.0', 0],
    ]);
    const ageBands = new Map<string, number>([
      ['0–17', 0],
      ['18–34', 0],
      ['35–54', 0],
      ['55+', 0],
    ]);

    for (const p of patients) {
      if (p.bmi != null) {
        if (p.bmi < 18.5) bmiBands.set('< 18.5', (bmiBands.get('< 18.5') ?? 0) + 1);
        else if (p.bmi < 25) bmiBands.set('18.5–24.9', (bmiBands.get('18.5–24.9') ?? 0) + 1);
        else if (p.bmi < 30) bmiBands.set('25.0–29.9', (bmiBands.get('25.0–29.9') ?? 0) + 1);
        else bmiBands.set('>= 30.0', (bmiBands.get('>= 30.0') ?? 0) + 1);
      }
      if (p.age < 18) ageBands.set('0–17', (ageBands.get('0–17') ?? 0) + 1);
      else if (p.age < 35) ageBands.set('18–34', (ageBands.get('18–34') ?? 0) + 1);
      else if (p.age < 55) ageBands.set('35–54', (ageBands.get('35–54') ?? 0) + 1);
      else ageBands.set('55+', (ageBands.get('55+') ?? 0) + 1);
    }

    const res: AnalyticsDemographics = {
      disclaimer:
        'Population statistics only. Clinic averages and distributions never constitute medical diagnoses.',
      by_gender: countMap(patients.map((p) => p.gender.replace('_', ' '))),
      by_city: countMap(patients.map((p) => p.city)),
      bmi_distribution: Array.from(bmiBands.entries())
        .filter(([, count]) => count > 0)
        .map(([label, count]) => ({ label, count })),
      age_distribution: Array.from(ageBands.entries()).map(([label, count]) => ({ label, count })),
    };
    return res as T;
  }

  if (pathname === '/analytics/vitals-trends' && method === 'GET') {
    const patients = filterPatientsByAnalyticsParams(qs);
    const patientIds = new Set(patients.map((p) => p.id));
    const grouped = new Map<string, VitalReading[]>();

    for (const v of demoDb.vitals) {
      if (!patientIds.has(v.patient_id)) continue;
      const day = v.recorded_at.slice(0, 10);
      const arr = grouped.get(day) ?? [];
      arr.push(v);
      grouped.set(day, arr);
    }

    const avgOrNull = (nums: Array<number | null>): number | null => {
      const valid = nums.filter((n): n is number => n != null);
      if (!valid.length) return null;
      return Number((valid.reduce((s, n) => s + n, 0) / valid.length).toFixed(1));
    };

    const series = Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, list]) => ({
        period,
        avg_systolic: avgOrNull(list.map((v) => v.systolic)),
        avg_diastolic: avgOrNull(list.map((v) => v.diastolic)),
        avg_heart_rate: avgOrNull(list.map((v) => v.heart_rate)),
        avg_blood_sugar: avgOrNull(list.map((v) => v.blood_sugar)),
        avg_cholesterol: avgOrNull(list.map((v) => v.cholesterol)),
        reading_count: list.length,
      }));

    const res: AnalyticsVitalsTrends = {
      disclaimer:
        'Population statistics only. Clinic averages and distributions never constitute medical diagnoses.',
      series,
    };
    return res as T;
  }

  // Audit logs
  if (pathname === '/audit-logs' && method === 'GET') {
    const entity = qs.get('entity')?.toUpperCase();
    const action = qs.get('action')?.toUpperCase();
    const entityId = qs.get('entity_id');
    const page = Number(qs.get('page') || 1);
    const pageSize = Number(qs.get('page_size') || 20);

    const items = demoDb.auditLogs.filter((log) => {
      if (entity && log.entity !== entity) return false;
      if (action && log.action !== action) return false;
      if (entityId && log.entity_id !== entityId) return false;
      return true;
    });

    return paginate<AuditLogEntry>(items, page, pageSize) as T;
  }

  // Users / staff
  if (pathname === '/users' && method === 'GET') {
    const page = Number(qs.get('page') || 1);
    const pageSize = Number(qs.get('page_size') || 25);
    return paginate<ClinicUser>(demoDb.staff, page, pageSize) as T;
  }

  if (pathname === '/users' && method === 'POST') {
    const payload = body as { name: string; email: string; role: UserRole };
    if (demoDb.staff.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
      throw new ApiError(409, 'EMAIL_EXISTS', 'A staff account with this email already exists.');
    }
    const created: ClinicUser = {
      id: nextId('usr'),
      clinic_id: CLINIC_ID,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    demoDb.staff.push(created);
    logDemoAudit('CREATE', 'USER', created.id);
    return created as T;
  }

  const userMatch = pathname.match(/^\/users\/([^/]+)$/);
  if (userMatch && method === 'PUT') {
    const id = decodeURIComponent(userMatch[1]);
    const user = demoDb.staff.find((u) => u.id === id);
    if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found.');
    const payload = body as { name?: string; role?: UserRole; is_active?: boolean };
    if (payload.name !== undefined) user.name = payload.name;
    if (payload.role !== undefined) user.role = payload.role;
    if (payload.is_active !== undefined) user.is_active = payload.is_active;
    logDemoAudit('UPDATE', 'USER', user.id);
    return user as T;
  }

  throw new ApiError(404, 'DEMO_ROUTE_NOT_FOUND', `Unhandled demo route: ${method} ${pathname}`);
}

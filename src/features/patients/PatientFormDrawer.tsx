import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../../shared/components/Button';
import { Drawer } from '../../shared/components/Drawer';
import { Input } from '../../shared/components/Input';
import { Select } from '../../shared/components/Select';
import { ApiError } from '../../shared/lib/apiClient';
import type { Patient, PatientCreateInput, PatientUpdateInput } from '../../shared/types/api';

const patientFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || /^[A-Za-z0-9_-]{2,32}$/.test(v),
        'Code must be 2–32 letters, numbers, dashes, or underscores.'
      ),
    name: z.string().trim().min(2, 'Full name is required (min 2 characters).').max(160),
    gender: z.enum(['male', 'female', 'non_binary', 'other']),
    date_of_birth: z
      .string()
      .min(1, 'Date of birth is required.')
      .refine((v) => {
        const parsed = new Date(v);
        if (Number.isNaN(parsed.getTime())) return false;
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        return parsed <= today && parsed.getFullYear() >= 1900;
      }, 'Enter a valid date between 1900 and today.'),
    city: z.string().trim().min(2, 'City is required.').max(120),
    phone: z
      .string()
      .trim()
      .regex(/^[+0-9()\-\s]{6,32}$/, 'Enter a valid phone number (6–32 chars).'),
    height_m: z
      .string()
      .trim()
      .optional()
      .refine((v) => {
        if (!v) return true;
        const n = Number(v);
        return !Number.isNaN(n) && n > 0.3 && n <= 2.8;
      }, 'Height must be between 0.31m and 2.8m.'),
    weight_kg: z
      .string()
      .trim()
      .optional()
      .refine((v) => {
        if (!v) return true;
        const n = Number(v);
        return !Number.isNaN(n) && n > 0.5 && n <= 500;
      }, 'Weight must be between 0.6kg and 500kg.'),
    ec_name: z.string().trim().max(140).optional(),
    ec_relationship: z.string().trim().max(80).optional(),
    ec_phone: z.string().trim().max(32).optional(),
  })
  .superRefine((data, ctx) => {
    const ecValues = [data.ec_name, data.ec_relationship, data.ec_phone].map((v) => v?.trim() || '');
    const hasAnyEc = ecValues.some(Boolean);
    if (!hasAnyEc) return;

    if (ecValues[0].length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ec_name'],
        message: 'Emergency contact name is required.',
      });
    }
    if (ecValues[1].length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ec_relationship'],
        message: 'Relationship is required.',
      });
    }
    if (!/^[+0-9()\-\s]{6,32}$/.test(ecValues[2])) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ec_phone'],
        message: 'Valid emergency contact phone is required.',
      });
    }
  });

type PatientFormValues = z.infer<typeof patientFormSchema>;

export interface PatientFormDrawerProps {
  open: boolean;
  patient: Patient | null;
  onClose: () => void;
  onSaveCreate: (payload: PatientCreateInput) => Promise<void>;
  onSaveUpdate: (patientId: string, payload: PatientUpdateInput) => Promise<void>;
}

export function PatientFormDrawer({
  open,
  patient,
  onClose,
  onSaveCreate,
  onSaveUpdate,
}: PatientFormDrawerProps) {
  const isEditing = Boolean(patient);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (patient) {
      reset({
        code: patient.code,
        name: patient.name,
        gender: patient.gender,
        date_of_birth: patient.date_of_birth,
        city: patient.city,
        phone: patient.phone,
        height_m: patient.height_m != null ? String(patient.height_m) : '',
        weight_kg: patient.weight_kg != null ? String(patient.weight_kg) : '',
        ec_name: patient.emergency_contact?.name ?? '',
        ec_relationship: patient.emergency_contact?.relationship ?? '',
        ec_phone: patient.emergency_contact?.phone ?? '',
      });
    } else {
      reset({
        code: '',
        name: '',
        gender: 'female',
        date_of_birth: '',
        city: '',
        phone: '',
        height_m: '',
        weight_kg: '',
        ec_name: '',
        ec_relationship: '',
        ec_phone: '',
      });
    }
  }, [open, patient, reset]);

  const heightStr = watch('height_m');
  const weightStr = watch('weight_kg');
  const h = heightStr ? Number(heightStr) : NaN;
  const w = weightStr ? Number(weightStr) : NaN;
  const computedBmi = h > 0.3 && w > 0.5 ? (w / (h * h)).toFixed(2) : null;

  const onSubmit = async (values: PatientFormValues) => {
    setServerError(null);
    const hasEc = Boolean(
      values.ec_name?.trim() || values.ec_relationship?.trim() || values.ec_phone?.trim()
    );

    const commonPayload = {
      name: values.name.trim(),
      gender: values.gender,
      date_of_birth: values.date_of_birth,
      city: values.city.trim(),
      phone: values.phone.trim(),
      height_m: values.height_m?.trim() ? Number(values.height_m) : null,
      weight_kg: values.weight_kg?.trim() ? Number(values.weight_kg) : null,
      emergency_contact: hasEc
        ? {
            name: values.ec_name!.trim(),
            relationship: values.ec_relationship!.trim(),
            phone: values.ec_phone!.trim(),
          }
        : null,
    };

    try {
      if (isEditing && patient) {
        await onSaveUpdate(patient.id, commonPayload);
      } else {
        await onSaveCreate({
          ...commonPayload,
          code: values.code?.trim() ? values.code.trim().toUpperCase() : null,
        });
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Failed to save patient record.');
      }
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Patient · ${patient?.code}` : 'Register New Patient'}
      subtitle="Validated clinic-scoped patient intake record"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="patient-form" loading={isSubmitting}>
            {isEditing ? 'Save changes' : 'Create patient'}
          </Button>
        </>
      }
    >
      <form id="patient-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200"
          >
            {serverError}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          {!isEditing && (
            <Input
              label="Patient Code (optional)"
              placeholder="Auto-generated e.g. P001"
              hint="Leave blank to auto-assign next clinic code."
              error={errors.code?.message}
              {...register('code')}
            />
          )}
          <div className={isEditing ? 'sm:col-span-2' : ''}>
            <Input
              label="Full Name"
              placeholder="Alice Carter"
              error={errors.name?.message}
              {...register('name')}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Select
            label="Gender"
            error={errors.gender?.message}
            options={[
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
              { value: 'non_binary', label: 'Non-binary' },
              { value: 'other', label: 'Other' },
            ]}
            {...register('gender')}
          />

          <Input
            label="Date of Birth"
            type="date"
            error={errors.date_of_birth?.message}
            {...register('date_of_birth')}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Input
            label="City"
            placeholder="Seattle"
            error={errors.city?.message}
            {...register('city')}
          />
          <Input
            label="Phone"
            placeholder="+1-206-555-0101"
            error={errors.phone?.message}
            {...register('phone')}
          />
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Anthropometrics
            </h3>
            {computedBmi && (
              <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-cyan-400">
                Calculated BMI: {computedBmi}
              </span>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Height (m)"
              type="number"
              step="0.01"
              placeholder="1.72"
              error={errors.height_m?.message}
              {...register('height_m')}
            />
            <Input
              label="Weight (kg)"
              type="number"
              step="0.1"
              placeholder="68.5"
              error={errors.weight_kg?.message}
              {...register('weight_kg')}
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Emergency Contact (optional)
          </h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Contact Name"
              placeholder="Bob Carter"
              error={errors.ec_name?.message}
              {...register('ec_name')}
            />
            <Input
              label="Relationship"
              placeholder="Spouse"
              error={errors.ec_relationship?.message}
              {...register('ec_relationship')}
            />
          </div>
          <Input
            label="Emergency Phone"
            placeholder="+1-206-555-0102"
            error={errors.ec_phone?.message}
            {...register('ec_phone')}
          />
        </div>
      </form>
    </Drawer>
  );
}

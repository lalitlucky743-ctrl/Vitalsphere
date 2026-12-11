from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError, ValidationAppError
from app.models.appointment import Appointment, AppointmentStatus
from app.models.user import UserRole
from app.repositories.appointment_repository import AppointmentRepository
from app.repositories.audit_repository import AuditRepository
from app.repositories.patient_repository import PatientRepository
from app.repositories.user_repository import UserRepository
from app.schemas.appointment import (
    AppointmentCreateRequest,
    AppointmentResponse,
    AppointmentUpdateRequest,
    DoctorSummary,
)
from app.schemas.common import PaginatedResponse, PaginationMeta


class AppointmentService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.appointments = AppointmentRepository(session)
        self.patients = PatientRepository(session)
        self.users = UserRepository(session)
        self.audit = AuditRepository(session)

    @staticmethod
    def _to_response(
        appt: Appointment, patient_name: str, patient_code: str, doctor_name: str
    ) -> AppointmentResponse:
        return AppointmentResponse(
            id=appt.id,
            clinic_id=appt.clinic_id,
            patient_id=appt.patient_id,
            doctor_id=appt.doctor_id,
            patient_name=patient_name,
            patient_code=patient_code,
            doctor_name=doctor_name,
            start_time=appt.start_time,
            end_time=appt.end_time,
            status=appt.status,
            reason=appt.reason,
            notes=appt.notes,
            created_at=appt.created_at,
        )

    async def list_doctors(self, clinic_id: uuid.UUID) -> list[DoctorSummary]:
        doctors = await self.appointments.list_doctors(clinic_id)
        return [DoctorSummary.model_validate(d) for d in doctors]

    async def list_appointments(
        self,
        clinic_id: uuid.UUID,
        *,
        start_from: datetime | None = None,
        end_to: datetime | None = None,
        doctor_id: uuid.UUID | None = None,
        patient_id: uuid.UUID | None = None,
        status: AppointmentStatus | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> PaginatedResponse[AppointmentResponse]:
        rows, total = await self.appointments.list_appointments(
            clinic_id,
            start_from=start_from,
            end_to=end_to,
            doctor_id=doctor_id,
            patient_id=patient_id,
            status=status,
            page=page,
            page_size=page_size,
        )
        return PaginatedResponse[AppointmentResponse](
            items=[self._to_response(a, pname, pcode, dname) for a, pname, pcode, dname in rows],
            meta=PaginationMeta.from_total(page=page, page_size=page_size, total=total),
        )

    async def create_appointment(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        payload: AppointmentCreateRequest,
        ip: str | None = None,
    ) -> AppointmentResponse:
        patient = await self.patients.get_by_id(clinic_id, payload.patient_id)
        if patient is None:
            raise NotFoundError("Patient not found in this clinic.")

        doctor = await self.users.get_by_id(clinic_id, payload.doctor_id)
        if (
            doctor is None
            or not doctor.is_active
            or doctor.role not in (UserRole.DOCTOR, UserRole.ADMIN)
        ):
            raise NotFoundError("Active doctor not found in this clinic.")

        conflict = await self.appointments.has_doctor_conflict(
            clinic_id,
            doctor_id=payload.doctor_id,
            start_time=payload.start_time,
            end_time=payload.end_time,
        )
        if conflict:
            raise ConflictError(
                "Selected doctor already has a scheduled appointment during this time slot.",
                code="APPOINTMENT_CONFLICT",
            )

        appt = await self.appointments.create(
            clinic_id=clinic_id,
            patient_id=payload.patient_id,
            doctor_id=payload.doctor_id,
            start_time=payload.start_time,
            end_time=payload.end_time,
            reason=payload.reason,
            notes=payload.notes,
        )
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="CREATE",
            entity="appointment",
            entity_id=str(appt.id),
            ip=ip,
        )
        await self.session.commit()
        return self._to_response(appt, patient.name, patient.code, doctor.name)

    async def update_appointment(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        appointment_id: uuid.UUID,
        payload: AppointmentUpdateRequest,
        ip: str | None = None,
    ) -> AppointmentResponse:
        appt = await self.appointments.get_by_id(clinic_id, appointment_id)
        if appt is None:
            raise NotFoundError("Appointment not found.")

        updates = payload.model_dump(exclude_unset=True)
        new_doctor_id = updates.get("doctor_id", appt.doctor_id)
        new_start = updates.get("start_time", appt.start_time)
        new_end = updates.get("end_time", appt.end_time)
        new_status = updates.get("status", appt.status)

        start_cmp = new_start.replace(tzinfo=None) if new_start.tzinfo else new_start
        end_cmp = new_end.replace(tzinfo=None) if new_end.tzinfo else new_end
        if end_cmp <= start_cmp:
            raise ValidationAppError("Appointment end_time must be after start_time.")

        if "doctor_id" in updates:
            doctor = await self.users.get_by_id(clinic_id, new_doctor_id)
            if (
                doctor is None
                or not doctor.is_active
                or doctor.role not in (UserRole.DOCTOR, UserRole.ADMIN)
            ):
                raise NotFoundError("Active doctor not found in this clinic.")

        if new_status == AppointmentStatus.SCHEDULED:
            conflict = await self.appointments.has_doctor_conflict(
                clinic_id,
                doctor_id=new_doctor_id,
                start_time=new_start,
                end_time=new_end,
                exclude_appointment_id=appt.id,
            )
            if conflict:
                raise ConflictError(
                    "Doctor already has an overlapping scheduled appointment.",
                    code="APPOINTMENT_CONFLICT",
                )

        if updates:
            await self.appointments.update(appt, updates=updates)

        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="UPDATE",
            entity="appointment",
            entity_id=str(appt.id),
            ip=ip,
        )
        await self.session.commit()
        enriched = await self.appointments.get_enriched_by_id(clinic_id, appt.id)
        if enriched is None:
            raise NotFoundError("Appointment not found.")
        return self._to_response(*enriched)

    async def delete_appointment(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        appointment_id: uuid.UUID,
        ip: str | None = None,
    ) -> None:
        appt = await self.appointments.get_by_id(clinic_id, appointment_id)
        if appt is None:
            raise NotFoundError("Appointment not found.")

        await self.appointments.delete(appt)
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="DELETE",
            entity="appointment",
            entity_id=str(appointment_id),
            ip=ip,
        )
        await self.session.commit()

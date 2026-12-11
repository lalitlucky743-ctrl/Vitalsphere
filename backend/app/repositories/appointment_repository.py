from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.appointment import Appointment, AppointmentStatus
from app.models.patient import Patient
from app.models.user import User, UserRole


class AppointmentRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_doctors(self, clinic_id: uuid.UUID) -> list[User]:
        stmt = (
            select(User)
            .where(
                User.clinic_id == clinic_id,
                User.is_active.is_(True),
                User.role.in_([UserRole.DOCTOR, UserRole.ADMIN]),
            )
            .order_by(User.name.asc())
        )
        rows = (await self.session.execute(stmt)).scalars().all()
        return list(rows)

    async def get_by_id(
        self, clinic_id: uuid.UUID, appointment_id: uuid.UUID
    ) -> Appointment | None:
        stmt = select(Appointment).where(
            Appointment.clinic_id == clinic_id,
            Appointment.id == appointment_id,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_enriched_by_id(
        self, clinic_id: uuid.UUID, appointment_id: uuid.UUID
    ) -> tuple[Appointment, str, str, str] | None:
        stmt = (
            select(
                Appointment,
                Patient.name.label("patient_name"),
                Patient.code.label("patient_code"),
                User.name.label("doctor_name"),
            )
            .join(Patient, Appointment.patient_id == Patient.id)
            .join(User, Appointment.doctor_id == User.id)
            .where(
                Appointment.clinic_id == clinic_id,
                Appointment.id == appointment_id,
            )
        )
        row = (await self.session.execute(stmt)).first()
        if row is None:
            return None
        return row[0], row[1], row[2], row[3]

    async def has_doctor_conflict(
        self,
        clinic_id: uuid.UUID,
        *,
        doctor_id: uuid.UUID,
        start_time: datetime,
        end_time: datetime,
        exclude_appointment_id: uuid.UUID | None = None,
    ) -> bool:
        stmt = select(Appointment.id).where(
            Appointment.clinic_id == clinic_id,
            Appointment.doctor_id == doctor_id,
            Appointment.status == AppointmentStatus.SCHEDULED,
            Appointment.start_time < end_time,
            Appointment.end_time > start_time,
        )
        if exclude_appointment_id is not None:
            stmt = stmt.where(Appointment.id != exclude_appointment_id)
        result = (await self.session.execute(stmt.limit(1))).first()
        return result is not None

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
    ) -> tuple[list[tuple[Appointment, str, str, str]], int]:
        base = (
            select(
                Appointment,
                Patient.name.label("patient_name"),
                Patient.code.label("patient_code"),
                User.name.label("doctor_name"),
            )
            .join(Patient, Appointment.patient_id == Patient.id)
            .join(User, Appointment.doctor_id == User.id)
            .where(
                Appointment.clinic_id == clinic_id,
                Patient.deleted_at.is_(None),
            )
        )

        if start_from is not None:
            base = base.where(Appointment.end_time >= start_from)
        if end_to is not None:
            base = base.where(Appointment.start_time <= end_to)
        if doctor_id is not None:
            base = base.where(Appointment.doctor_id == doctor_id)
        if patient_id is not None:
            base = base.where(Appointment.patient_id == patient_id)
        if status is not None:
            base = base.where(Appointment.status == status)

        count_stmt = select(func.count()).select_from(base.subquery())
        total = (await self.session.execute(count_stmt)).scalar_one()

        stmt = (
            base.order_by(Appointment.start_time.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = (await self.session.execute(stmt)).all()
        return [(r[0], r[1], r[2], r[3]) for r in rows], int(total)

    async def create(
        self,
        *,
        clinic_id: uuid.UUID,
        patient_id: uuid.UUID,
        doctor_id: uuid.UUID,
        start_time: datetime,
        end_time: datetime,
        reason: str,
        notes: str | None,
    ) -> Appointment:
        appointment = Appointment(
            clinic_id=clinic_id,
            patient_id=patient_id,
            doctor_id=doctor_id,
            start_time=start_time,
            end_time=end_time,
            status=AppointmentStatus.SCHEDULED,
            reason=reason,
            notes=notes,
        )
        self.session.add(appointment)
        await self.session.flush()
        return appointment

    async def update(
        self, appointment: Appointment, *, updates: dict[str, Any]
    ) -> Appointment:
        for field, value in updates.items():
            setattr(appointment, field, value)
        await self.session.flush()
        return appointment

    async def delete(self, appointment: Appointment) -> None:
        await self.session.delete(appointment)
        await self.session.flush()

from __future__ import annotations

import re
import uuid
from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.patient import Patient

CODE_NUM_RE = re.compile(r"^P(\d+)$")

SORT_COLUMNS = {
    "code": Patient.code,
    "name": Patient.name,
    "created_at": Patient.created_at,
    "date_of_birth": Patient.date_of_birth,
    "city": Patient.city,
}


class PatientRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_id(
        self,
        clinic_id: uuid.UUID,
        patient_id: uuid.UUID,
        *,
        include_deleted: bool = False,
    ) -> Patient | None:
        stmt = select(Patient).where(
            Patient.clinic_id == clinic_id,
            Patient.id == patient_id,
        )
        if not include_deleted:
            stmt = stmt.where(Patient.deleted_at.is_(None))
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_code(
        self,
        clinic_id: uuid.UUID,
        code: str,
        *,
        include_deleted: bool = True,
    ) -> Patient | None:
        stmt = select(Patient).where(
            Patient.clinic_id == clinic_id,
            Patient.code == code,
        )
        if not include_deleted:
            stmt = stmt.where(Patient.deleted_at.is_(None))
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def generate_next_code(self, clinic_id: uuid.UUID) -> str:
        stmt = select(Patient.code).where(Patient.clinic_id == clinic_id)
        codes = (await self.session.execute(stmt)).scalars().all()
        max_num = 0
        for code in codes:
            match = CODE_NUM_RE.match(code)
            if match:
                max_num = max(max_num, int(match.group(1)))
        return f"P{max_num + 1:03d}"

    def _build_filtered_query(
        self,
        clinic_id: uuid.UUID,
        *,
        search: str | None = None,
        gender: str | None = None,
        city: str | None = None,
    ):
        stmt = select(Patient).where(
            Patient.clinic_id == clinic_id,
            Patient.deleted_at.is_(None),
        )
        if search:
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Patient.name.ilike(term),
                    Patient.code.ilike(term),
                    Patient.city.ilike(term),
                    Patient.phone.ilike(term),
                )
            )
        if gender:
            stmt = stmt.where(Patient.gender == gender.strip())
        if city:
            stmt = stmt.where(Patient.city.ilike(city.strip()))
        return stmt

    async def list_patients(
        self,
        clinic_id: uuid.UUID,
        *,
        search: str | None = None,
        gender: str | None = None,
        city: str | None = None,
        sort_by: str = "created_at",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Patient], int]:
        base = self._build_filtered_query(
            clinic_id,
            search=search,
            gender=gender,
            city=city,
        )
        count_stmt = select(func.count()).select_from(base.subquery())
        total = (await self.session.execute(count_stmt)).scalar_one()

        sort_col = SORT_COLUMNS.get(sort_by, Patient.created_at)
        order_fn = asc if sort_dir.lower() == "asc" else desc

        stmt = (
            base.order_by(order_fn(sort_col), asc(Patient.id))
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = (await self.session.execute(stmt)).scalars().all()
        return list(rows), int(total)

    async def list_for_export(
        self,
        clinic_id: uuid.UUID,
        *,
        search: str | None = None,
        gender: str | None = None,
        city: str | None = None,
        sort_by: str = "code",
        sort_dir: str = "asc",
        limit: int = 5000,
    ) -> list[Patient]:
        base = self._build_filtered_query(
            clinic_id,
            search=search,
            gender=gender,
            city=city,
        )
        sort_col = SORT_COLUMNS.get(sort_by, Patient.code)
        order_fn = asc if sort_dir.lower() == "asc" else desc
        stmt = base.order_by(order_fn(sort_col)).limit(limit)
        rows = (await self.session.execute(stmt)).scalars().all()
        return list(rows)

    async def create(
        self,
        *,
        clinic_id: uuid.UUID,
        code: str,
        name: str,
        gender: str,
        date_of_birth: date,
        city: str,
        phone: str,
        height_m: float | None,
        weight_kg: float | None,
        emergency_contact: dict[str, Any] | None,
    ) -> Patient:
        patient = Patient(
            clinic_id=clinic_id,
            code=code,
            name=name,
            gender=gender,
            date_of_birth=date_of_birth,
            city=city,
            phone=phone,
            height_m=height_m,
            weight_kg=weight_kg,
            emergency_contact=emergency_contact,
        )
        self.session.add(patient)
        await self.session.flush()
        return patient

    async def update(
        self,
        patient: Patient,
        *,
        updates: dict[str, Any],
    ) -> Patient:
        for field, value in updates.items():
            setattr(patient, field, value)
        patient.updated_at = datetime.now(timezone.utc)
        await self.session.flush()
        return patient

    async def soft_delete(self, patient: Patient) -> Patient:
        now = datetime.now(timezone.utc)
        patient.deleted_at = now
        patient.updated_at = now
        await self.session.flush()
        return patient

    async def restore(self, patient: Patient) -> Patient:
        patient.deleted_at = None
        patient.updated_at = datetime.now(timezone.utc)
        await self.session.flush()
        return patient


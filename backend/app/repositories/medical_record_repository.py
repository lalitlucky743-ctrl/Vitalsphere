from __future__ import annotations

import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.medical_record import MedicalRecord, MedicalRecordType


class MedicalRecordRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_for_patient(
        self,
        clinic_id: uuid.UUID,
        patient_id: uuid.UUID,
        *,
        record_type: MedicalRecordType | None = None,
    ) -> list[MedicalRecord]:
        stmt = select(MedicalRecord).where(
            MedicalRecord.clinic_id == clinic_id,
            MedicalRecord.patient_id == patient_id,
        )
        if record_type is not None:
            stmt = stmt.where(MedicalRecord.type == record_type)
        stmt = stmt.order_by(MedicalRecord.created_at.desc())
        rows = (await self.session.execute(stmt)).scalars().all()
        return list(rows)

    async def get_by_id(
        self,
        clinic_id: uuid.UUID,
        patient_id: uuid.UUID,
        record_id: uuid.UUID,
    ) -> MedicalRecord | None:
        stmt = select(MedicalRecord).where(
            MedicalRecord.clinic_id == clinic_id,
            MedicalRecord.patient_id == patient_id,
            MedicalRecord.id == record_id,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create(
        self,
        *,
        clinic_id: uuid.UUID,
        patient_id: uuid.UUID,
        record_type: MedicalRecordType,
        title: str,
        notes: str | None,
        started_at: date | None,
    ) -> MedicalRecord:
        record = MedicalRecord(
            clinic_id=clinic_id,
            patient_id=patient_id,
            type=record_type,
            title=title,
            notes=notes,
            started_at=started_at,
        )
        self.session.add(record)
        await self.session.flush()
        return record

    async def delete(self, record: MedicalRecord) -> None:
        await self.session.delete(record)
        await self.session.flush()

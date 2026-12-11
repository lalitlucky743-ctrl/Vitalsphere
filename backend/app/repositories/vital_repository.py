from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.vital import Vital


class VitalRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_for_patient(
        self,
        clinic_id: uuid.UUID,
        patient_id: uuid.UUID,
        *,
        limit: int = 200,
    ) -> list[Vital]:
        stmt = (
            select(Vital)
            .where(
                Vital.clinic_id == clinic_id,
                Vital.patient_id == patient_id,
            )
            .order_by(Vital.recorded_at.asc())
            .limit(limit)
        )
        rows = (await self.session.execute(stmt)).scalars().all()
        return list(rows)

    async def create(
        self,
        *,
        clinic_id: uuid.UUID,
        patient_id: uuid.UUID,
        recorded_by: uuid.UUID,
        recorded_at: datetime,
        systolic: int | None,
        diastolic: int | None,
        heart_rate: int | None,
        cholesterol: float | None,
        blood_sugar: float | None,
        weight_kg: float | None,
    ) -> Vital:
        vital = Vital(
            clinic_id=clinic_id,
            patient_id=patient_id,
            recorded_by=recorded_by,
            recorded_at=recorded_at,
            systolic=systolic,
            diastolic=diastolic,
            heart_rate=heart_rate,
            cholesterol=cholesterol,
            blood_sugar=blood_sugar,
            weight_kg=weight_kg,
        )
        self.session.add(vital)
        await self.session.flush()
        return vital

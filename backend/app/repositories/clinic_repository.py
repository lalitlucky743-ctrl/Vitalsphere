from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.clinic import Clinic


class ClinicRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, *, name: str) -> Clinic:
        clinic = Clinic(name=name)
        self.session.add(clinic)
        await self.session.flush()
        return clinic

    async def get_by_id(self, clinic_id: uuid.UUID) -> Clinic | None:
        stmt = select(Clinic).where(Clinic.id == clinic_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

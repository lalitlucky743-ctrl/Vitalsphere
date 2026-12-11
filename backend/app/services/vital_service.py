from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.repositories.audit_repository import AuditRepository
from app.repositories.patient_repository import PatientRepository
from app.repositories.vital_repository import VitalRepository
from app.schemas.vital import VitalCreateRequest, VitalResponse


class VitalService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.patients = PatientRepository(session)
        self.vitals = VitalRepository(session)
        self.audit = AuditRepository(session)

    async def list_vitals(
        self,
        clinic_id: uuid.UUID,
        *,
        patient_id: uuid.UUID,
    ) -> list[VitalResponse]:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")
        rows = await self.vitals.list_for_patient(clinic_id, patient_id)
        return [VitalResponse.model_validate(row) for row in rows]

    async def create_vital(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        patient_id: uuid.UUID,
        payload: VitalCreateRequest,
        ip: str | None = None,
    ) -> VitalResponse:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")

        recorded_at = payload.recorded_at or datetime.now(timezone.utc)
        vital = await self.vitals.create(
            clinic_id=clinic_id,
            patient_id=patient_id,
            recorded_by=actor_id,
            recorded_at=recorded_at,
            systolic=payload.systolic,
            diastolic=payload.diastolic,
            heart_rate=payload.heart_rate,
            cholesterol=payload.cholesterol,
            blood_sugar=payload.blood_sugar,
            weight_kg=payload.weight_kg,
        )
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="CREATE",
            entity="vital",
            entity_id=str(vital.id),
            ip=ip,
        )
        await self.session.commit()
        return VitalResponse.model_validate(vital)

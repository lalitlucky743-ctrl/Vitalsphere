from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.models.medical_record import MedicalRecordType
from app.repositories.audit_repository import AuditRepository
from app.repositories.medical_record_repository import MedicalRecordRepository
from app.repositories.patient_repository import PatientRepository
from app.schemas.medical_record import MedicalRecordCreateRequest, MedicalRecordResponse


class MedicalRecordService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.patients = PatientRepository(session)
        self.records = MedicalRecordRepository(session)
        self.audit = AuditRepository(session)

    async def list_records(
        self,
        clinic_id: uuid.UUID,
        *,
        patient_id: uuid.UUID,
        record_type: MedicalRecordType | None = None,
    ) -> list[MedicalRecordResponse]:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")
        rows = await self.records.list_for_patient(
            clinic_id, patient_id, record_type=record_type
        )
        return [MedicalRecordResponse.model_validate(row) for row in rows]

    async def create_record(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        patient_id: uuid.UUID,
        payload: MedicalRecordCreateRequest,
        ip: str | None = None,
    ) -> MedicalRecordResponse:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")

        record = await self.records.create(
            clinic_id=clinic_id,
            patient_id=patient_id,
            record_type=payload.type,
            title=payload.title,
            notes=payload.notes,
            started_at=payload.started_at,
        )
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="CREATE",
            entity="medical_record",
            entity_id=str(record.id),
            ip=ip,
        )
        await self.session.commit()
        return MedicalRecordResponse.model_validate(record)

    async def delete_record(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        patient_id: uuid.UUID,
        record_id: uuid.UUID,
        ip: str | None = None,
    ) -> None:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")

        record = await self.records.get_by_id(clinic_id, patient_id, record_id)
        if record is None:
            raise NotFoundError("Medical record not found.")

        await self.records.delete(record)
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="DELETE",
            entity="medical_record",
            entity_id=str(record_id),
            ip=ip,
        )
        await self.session.commit()

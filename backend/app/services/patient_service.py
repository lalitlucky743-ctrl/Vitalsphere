from __future__ import annotations

import csv
import io
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError
from app.repositories.audit_repository import AuditRepository
from app.repositories.patient_repository import PatientRepository
from app.schemas.common import PaginatedResponse, PaginationMeta
from app.schemas.patient import PatientCreateRequest, PatientResponse, PatientUpdateRequest

CSV_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe_csv_cell(value: object) -> str:
    text = "" if value is None else str(value)
    if text.startswith(CSV_FORMULA_PREFIXES):
        return f"'{text}"
    return text


class PatientService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.patients = PatientRepository(session)
        self.audit = AuditRepository(session)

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
    ) -> PaginatedResponse[PatientResponse]:
        items, total = await self.patients.list_patients(
            clinic_id,
            search=search,
            gender=gender,
            city=city,
            sort_by=sort_by,
            sort_dir=sort_dir,
            page=page,
            page_size=page_size,
        )
        return PaginatedResponse[PatientResponse](
            items=[PatientResponse.model_validate(p) for p in items],
            meta=PaginationMeta.from_total(page=page, page_size=page_size, total=total),
        )

    async def get_patient(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        patient_id: uuid.UUID,
        ip: str | None = None,
    ) -> PatientResponse:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")

        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="VIEW",
            entity="patient",
            entity_id=str(patient.id),
            ip=ip,
        )
        await self.session.commit()
        return PatientResponse.model_validate(patient)

    async def create_patient(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        payload: PatientCreateRequest,
        ip: str | None = None,
    ) -> PatientResponse:
        code = payload.code
        if code:
            existing = await self.patients.get_by_code(clinic_id, code, include_deleted=True)
            if existing is not None:
                raise ConflictError(
                    f"Patient code '{code}' already exists in this clinic.",
                    code="PATIENT_CODE_EXISTS",
                )
        else:
            code = await self.patients.generate_next_code(clinic_id)

        patient = await self.patients.create(
            clinic_id=clinic_id,
            code=code,
            name=payload.name,
            gender=payload.gender,
            date_of_birth=payload.date_of_birth,
            city=payload.city,
            phone=payload.phone,
            height_m=payload.height_m,
            weight_kg=payload.weight_kg,
            emergency_contact=(
                payload.emergency_contact.model_dump() if payload.emergency_contact else None
            ),
        )
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="CREATE",
            entity="patient",
            entity_id=str(patient.id),
            ip=ip,
        )
        await self.session.commit()
        return PatientResponse.model_validate(patient)

    async def update_patient(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        patient_id: uuid.UUID,
        payload: PatientUpdateRequest,
        ip: str | None = None,
    ) -> PatientResponse:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "emergency_contact" in updates and payload.emergency_contact is not None:
            updates["emergency_contact"] = payload.emergency_contact.model_dump()

        if updates:
            patient = await self.patients.update(patient, updates=updates)

        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="UPDATE",
            entity="patient",
            entity_id=str(patient.id),
            ip=ip,
        )
        await self.session.commit()
        return PatientResponse.model_validate(patient)

    async def soft_delete_patient(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        patient_id: uuid.UUID,
        ip: str | None = None,
    ) -> None:
        patient = await self.patients.get_by_id(clinic_id, patient_id)
        if patient is None:
            raise NotFoundError("Patient not found.")

        await self.patients.soft_delete(patient)
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="DELETE",
            entity="patient",
            entity_id=str(patient.id),
            ip=ip,
        )
        await self.session.commit()

    async def restore_patient(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        patient_id: uuid.UUID,
        ip: str | None = None,
    ) -> PatientResponse:
        patient = await self.patients.get_by_id(
            clinic_id, patient_id, include_deleted=True
        )
        if patient is None or patient.deleted_at is None:
            raise NotFoundError("Archived patient not found.")

        restored = await self.patients.restore(patient)
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="RESTORE",
            entity="patient",
            entity_id=str(restored.id),
            ip=ip,
        )
        await self.session.commit()
        return PatientResponse.model_validate(restored)


    async def export_patients_csv(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        search: str | None = None,
        gender: str | None = None,
        city: str | None = None,
        sort_by: str = "code",
        sort_dir: str = "asc",
        ip: str | None = None,
    ) -> str:
        rows = await self.patients.list_for_export(
            clinic_id,
            search=search,
            gender=gender,
            city=city,
            sort_by=sort_by,
            sort_dir=sort_dir,
        )
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="EXPORT",
            entity="patient",
            entity_id="csv_export",
            ip=ip,
        )
        await self.session.commit()

        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "Code",
                "Name",
                "Gender",
                "Date of Birth",
                "Age",
                "City",
                "Phone",
                "Height (m)",
                "Weight (kg)",
                "BMI",
            ]
        )
        for p in rows:
            writer.writerow(
                [
                    _safe_csv_cell(p.code),
                    _safe_csv_cell(p.name),
                    _safe_csv_cell(p.gender),
                    _safe_csv_cell(p.date_of_birth.isoformat()),
                    _safe_csv_cell(p.age),
                    _safe_csv_cell(p.city),
                    _safe_csv_cell(p.phone),
                    _safe_csv_cell(p.height_m),
                    _safe_csv_cell(p.weight_kg),
                    _safe_csv_cell(p.bmi),
                ]
            )
        return buf.getvalue()

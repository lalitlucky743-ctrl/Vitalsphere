from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_user, require_roles
from app.db.session import get_db_session
from app.models.medical_record import MedicalRecordType
from app.models.user import User, UserRole
from app.schemas.auth import MessageResponse
from app.schemas.medical_record import MedicalRecordCreateRequest, MedicalRecordResponse
from app.services.medical_record_service import MedicalRecordService

router = APIRouter(prefix="/patients/{patient_id}/records", tags=["medical-records"])


@router.get("", response_model=list[MedicalRecordResponse])
async def list_medical_records(
    patient_id: uuid.UUID,
    record_type: MedicalRecordType | None = Query(default=None, alias="type"),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[MedicalRecordResponse]:
    service = MedicalRecordService(session)
    return await service.list_records(
        current_user.clinic_id,
        patient_id=patient_id,
        record_type=record_type,
    )


@router.post("", response_model=MedicalRecordResponse, status_code=status.HTTP_201_CREATED)
async def create_medical_record(
    patient_id: uuid.UUID,
    payload: MedicalRecordCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MedicalRecordResponse:
    service = MedicalRecordService(session)
    return await service.create_record(
        current_user.clinic_id,
        actor_id=current_user.id,
        patient_id=patient_id,
        payload=payload,
        ip=get_client_ip(request),
    )


@router.delete("/{record_id}", response_model=MessageResponse)
async def delete_medical_record(
    patient_id: uuid.UUID,
    record_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.DOCTOR)),
    session: AsyncSession = Depends(get_db_session),
) -> MessageResponse:
    service = MedicalRecordService(session)
    await service.delete_record(
        current_user.clinic_id,
        actor_id=current_user.id,
        patient_id=patient_id,
        record_id=record_id,
        ip=get_client_ip(request),
    )
    return MessageResponse(message="Medical record deleted.")

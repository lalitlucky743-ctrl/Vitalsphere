from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_user
from app.db.session import get_db_session
from app.models.user import User
from app.schemas.vital import VitalCreateRequest, VitalResponse
from app.services.vital_service import VitalService

router = APIRouter(prefix="/patients/{patient_id}/vitals", tags=["vitals"])


@router.get("", response_model=list[VitalResponse])
async def list_patient_vitals(
    patient_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[VitalResponse]:
    service = VitalService(session)
    return await service.list_vitals(current_user.clinic_id, patient_id=patient_id)


@router.post("", response_model=VitalResponse, status_code=status.HTTP_201_CREATED)
async def create_patient_vital(
    patient_id: uuid.UUID,
    payload: VitalCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> VitalResponse:
    service = VitalService(session)
    return await service.create_vital(
        current_user.clinic_id,
        actor_id=current_user.id,
        patient_id=patient_id,
        payload=payload,
        ip=get_client_ip(request),
    )

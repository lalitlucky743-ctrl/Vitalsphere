from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_user, require_roles
from app.db.session import get_db_session
from app.models.appointment import AppointmentStatus
from app.models.user import User, UserRole
from app.schemas.appointment import (
    AppointmentCreateRequest,
    AppointmentResponse,
    AppointmentUpdateRequest,
    DoctorSummary,
)
from app.schemas.auth import MessageResponse
from app.schemas.common import PaginatedResponse
from app.services.appointment_service import AppointmentService

router = APIRouter(prefix="/appointments", tags=["appointments"])


@router.get("/doctors", response_model=list[DoctorSummary])
async def list_clinic_doctors(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[DoctorSummary]:
    service = AppointmentService(session)
    return await service.list_doctors(current_user.clinic_id)


@router.get("", response_model=PaginatedResponse[AppointmentResponse])
async def list_appointments(
    start_from: datetime | None = Query(default=None),
    end_to: datetime | None = Query(default=None),
    doctor_id: uuid.UUID | None = Query(default=None),
    patient_id: uuid.UUID | None = Query(default=None),
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1, le=1000),
    page_size: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> PaginatedResponse[AppointmentResponse]:
    service = AppointmentService(session)
    return await service.list_appointments(
        current_user.clinic_id,
        start_from=start_from,
        end_to=end_to,
        doctor_id=doctor_id,
        patient_id=patient_id,
        status=status_filter,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
async def create_appointment(
    payload: AppointmentCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AppointmentResponse:
    service = AppointmentService(session)
    return await service.create_appointment(
        current_user.clinic_id,
        actor_id=current_user.id,
        payload=payload,
        ip=get_client_ip(request),
    )


@router.put("/{appointment_id}", response_model=AppointmentResponse)
async def update_appointment(
    appointment_id: uuid.UUID,
    payload: AppointmentUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AppointmentResponse:
    service = AppointmentService(session)
    return await service.update_appointment(
        current_user.clinic_id,
        actor_id=current_user.id,
        appointment_id=appointment_id,
        payload=payload,
        ip=get_client_ip(request),
    )


@router.delete("/{appointment_id}", response_model=MessageResponse)
async def delete_appointment(
    appointment_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.DOCTOR)),
    session: AsyncSession = Depends(get_db_session),
) -> MessageResponse:
    service = AppointmentService(session)
    await service.delete_appointment(
        current_user.clinic_id,
        actor_id=current_user.id,
        appointment_id=appointment_id,
        ip=get_client_ip(request),
    )
    return MessageResponse(message="Appointment deleted.")

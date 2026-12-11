from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_user, require_roles
from app.db.session import get_db_session
from app.models.user import User, UserRole
from app.schemas.auth import MessageResponse
from app.schemas.common import PaginatedResponse
from app.schemas.patient import PatientCreateRequest, PatientResponse, PatientUpdateRequest
from app.services.patient_service import PatientService

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("", response_model=PaginatedResponse[PatientResponse])
async def list_patients(
    search: str | None = Query(default=None, max_length=120),
    gender: str | None = Query(default=None, max_length=32),
    city: str | None = Query(default=None, max_length=120),
    sort_by: Literal["code", "name", "created_at", "date_of_birth", "city"] = Query(
        default="created_at"
    ),
    sort_dir: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> PaginatedResponse[PatientResponse]:
    service = PatientService(session)
    return await service.list_patients(
        current_user.clinic_id,
        search=search,
        gender=gender,
        city=city,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
async def create_patient(
    payload: PatientCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> PatientResponse:
    service = PatientService(session)
    return await service.create_patient(
        current_user.clinic_id,
        actor_id=current_user.id,
        payload=payload,
        ip=get_client_ip(request),
    )


@router.get("/export.csv")
async def export_patients_csv(
    request: Request,
    search: str | None = Query(default=None, max_length=120),
    gender: str | None = Query(default=None, max_length=32),
    city: str | None = Query(default=None, max_length=120),
    sort_by: Literal["code", "name", "created_at", "date_of_birth", "city"] = Query(default="code"),
    sort_dir: Literal["asc", "desc"] = Query(default="asc"),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> Response:
    service = PatientService(session)
    csv_content = await service.export_patients_csv(
        current_user.clinic_id,
        actor_id=current_user.id,
        search=search,
        gender=gender,
        city=city,
        sort_by=sort_by,
        sort_dir=sort_dir,
        ip=get_client_ip(request),
    )
    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="patients.csv"'},
    )


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient(
    patient_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> PatientResponse:
    service = PatientService(session)
    return await service.get_patient(
        current_user.clinic_id,
        actor_id=current_user.id,
        patient_id=patient_id,
        ip=get_client_ip(request),
    )


@router.put("/{patient_id}", response_model=PatientResponse)
async def update_patient(
    patient_id: uuid.UUID,
    payload: PatientUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> PatientResponse:
    service = PatientService(session)
    return await service.update_patient(
        current_user.clinic_id,
        actor_id=current_user.id,
        patient_id=patient_id,
        payload=payload,
        ip=get_client_ip(request),
    )


@router.delete("/{patient_id}", response_model=MessageResponse)
async def delete_patient(
    patient_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.DOCTOR)),
    session: AsyncSession = Depends(get_db_session),
) -> MessageResponse:
    service = PatientService(session)
    await service.soft_delete_patient(
        current_user.clinic_id,
        actor_id=current_user.id,
        patient_id=patient_id,
        ip=get_client_ip(request),
    )
    return MessageResponse(message="Patient archived successfully.")


@router.post("/{patient_id}/restore", response_model=PatientResponse)
async def restore_patient(
    patient_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.DOCTOR)),
    session: AsyncSession = Depends(get_db_session),
) -> PatientResponse:
    service = PatientService(session)
    return await service.restore_patient(
        current_user.clinic_id,
        actor_id=current_user.id,
        patient_id=patient_id,
        ip=get_client_ip(request),
    )


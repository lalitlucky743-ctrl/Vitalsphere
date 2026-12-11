from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_user
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.core.security import clear_refresh_cookie, set_refresh_cookie
from app.db.session import get_db_session
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    MessageResponse,
    RegisterClinicRequest,
    UserProfile,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()


@router.post(
    "/register-clinic",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register_clinic(
    payload: RegisterClinicRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
) -> AuthTokenResponse:
    service = AuthService(session)
    token_response, raw_refresh = await service.register_clinic(
        payload, ip=get_client_ip(request)
    )
    set_refresh_cookie(response, raw_refresh)
    return token_response


@router.post("/login", response_model=AuthTokenResponse)
@limiter.limit(settings.RATE_LIMIT_LOGIN)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
) -> AuthTokenResponse:
    service = AuthService(session)
    token_response, raw_refresh = await service.login(
        payload, ip=get_client_ip(request)
    )
    set_refresh_cookie(response, raw_refresh)
    return token_response


@router.post("/refresh", response_model=AuthTokenResponse)
async def refresh_token(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
) -> AuthTokenResponse:
    raw_refresh = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    service = AuthService(session)
    token_response, new_raw_refresh = await service.refresh(
        raw_refresh, ip=get_client_ip(request)
    )
    set_refresh_cookie(response, new_raw_refresh)
    return token_response


@router.post("/logout", response_model=MessageResponse)
async def logout(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
) -> MessageResponse:
    raw_refresh = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    service = AuthService(session)
    await service.logout(raw_refresh, ip=get_client_ip(request))
    clear_refresh_cookie(response)
    return MessageResponse(message="Logged out successfully.")


@router.get("/me", response_model=UserProfile)
async def read_me(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> UserProfile:
    service = AuthService(session)
    return await service.get_me(
        user_id=current_user.id,
        clinic_id=current_user.clinic_id,
    )

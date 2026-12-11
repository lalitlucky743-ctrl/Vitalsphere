from __future__ import annotations

import secrets
import uuid
from collections.abc import Callable

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token, hash_password
from app.db.session import get_db_session
from app.models.user import User, UserRole
from app.repositories.clinic_repository import ClinicRepository
from app.repositories.user_repository import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_client_ip(request: Request) -> str | None:
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    if request.client:
        return request.client.host
    return None


async def _get_or_create_workspace_user(session: AsyncSession) -> User:
    stmt = (
        select(User)
        .where(User.is_active.is_(True))
        .order_by(User.created_at.asc())
        .limit(1)
    )
    user = (await session.execute(stmt)).scalar_one_or_none()
    if user is not None:
        return user

    clinics = ClinicRepository(session)
    users = UserRepository(session)
    clinic = await clinics.create(name="VitalSphere Clinic Workspace")
    workspace_user = await users.create(
        clinic_id=clinic.id,
        name="Clinic Workspace",
        email="workspace@vitalsphere.local",
        password_hash=hash_password(secrets.token_urlsafe(32)),
        role=UserRole.ADMIN,
        is_active=True,
    )
    await session.commit()
    await session.refresh(workspace_user)
    return workspace_user


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_db_session),
) -> User:
    settings = get_settings()

    if credentials is None or credentials.scheme.lower() != "bearer":
        if settings.AUTH_BYPASS and settings.APP_ENV != "production":
            return await _get_or_create_workspace_user(session)
        raise UnauthorizedError("Missing or invalid authorization header.")

    payload = decode_access_token(credentials.credentials)
    if payload is None:
        raise UnauthorizedError("Invalid or expired access token.")

    try:
        user_id = uuid.UUID(str(payload["sub"]))
        clinic_id = uuid.UUID(str(payload["clinic_id"]))
    except (KeyError, ValueError) as exc:
        raise UnauthorizedError("Invalid token claims.") from exc

    repo = UserRepository(session)
    user = await repo.get_by_id(clinic_id, user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("Authenticated user is inactive or unavailable.")
    return user


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    async def _role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise ForbiddenError("You do not have permission to perform this action.")
        return current_user

    return _role_checker

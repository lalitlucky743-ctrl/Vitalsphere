from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError
from app.core.security import hash_password
from app.repositories.audit_repository import AuditRepository
from app.repositories.user_repository import UserRepository
from app.schemas.common import PaginatedResponse, PaginationMeta
from app.schemas.user import UserCreateRequest, UserResponse, UserUpdateRequest


class UserService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.audit = AuditRepository(session)

    async def list_users(
        self,
        clinic_id: uuid.UUID,
        *,
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedResponse[UserResponse]:
        items, total = await self.users.list_by_clinic(
            clinic_id,
            page=page,
            page_size=page_size,
        )
        return PaginatedResponse[UserResponse](
            items=[UserResponse.model_validate(u) for u in items],
            meta=PaginationMeta.from_total(page=page, page_size=page_size, total=total),
        )

    async def create_user(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        payload: UserCreateRequest,
        ip: str | None = None,
    ) -> UserResponse:
        existing = await self.users.get_by_email(payload.email)
        if existing is not None:
            raise ConflictError("A user with this email already exists.", code="EMAIL_EXISTS")

        user = await self.users.create(
            clinic_id=clinic_id,
            name=payload.name,
            email=payload.email,
            password_hash=hash_password(payload.password),
            role=payload.role,
            is_active=True,
        )
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="CREATE",
            entity="user",
            entity_id=str(user.id),
            ip=ip,
        )
        await self.session.commit()
        return UserResponse.model_validate(user)

    async def update_user(
        self,
        clinic_id: uuid.UUID,
        *,
        actor_id: uuid.UUID,
        target_user_id: uuid.UUID,
        payload: UserUpdateRequest,
        ip: str | None = None,
    ) -> UserResponse:
        user = await self.users.get_by_id(clinic_id, target_user_id)
        if user is None:
            raise NotFoundError("User not found.")

        updated = await self.users.update(
            user,
            name=payload.name,
            role=payload.role,
            is_active=payload.is_active,
        )
        await self.audit.log_event(
            clinic_id=clinic_id,
            user_id=actor_id,
            action="UPDATE",
            entity="user",
            entity_id=str(updated.id),
            ip=ip,
        )
        await self.session.commit()
        return UserResponse.model_validate(updated)

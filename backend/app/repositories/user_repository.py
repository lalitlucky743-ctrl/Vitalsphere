from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserRole


class UserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_email(self, email: str) -> User | None:
        """Lookup by globally unique email (used during login/registration)."""
        stmt = select(User).where(User.email == email.lower())
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_id(self, clinic_id: uuid.UUID, user_id: uuid.UUID) -> User | None:
        stmt = select(User).where(User.clinic_id == clinic_id, User.id == user_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_by_clinic(
        self,
        clinic_id: uuid.UUID,
        *,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[User], int]:
        base = select(User).where(User.clinic_id == clinic_id)
        count_stmt = select(func.count()).select_from(base.subquery())
        total = (await self.session.execute(count_stmt)).scalar_one()

        stmt = (
            base.order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = (await self.session.execute(stmt)).scalars().all()
        return list(rows), int(total)

    async def create(
        self,
        *,
        clinic_id: uuid.UUID,
        name: str,
        email: str,
        password_hash: str,
        role: UserRole,
        is_active: bool = True,
    ) -> User:
        user = User(
            clinic_id=clinic_id,
            name=name,
            email=email.lower(),
            password_hash=password_hash,
            role=role,
            is_active=is_active,
        )
        self.session.add(user)
        await self.session.flush()
        return user

    async def update_login_state(
        self,
        user: User,
        *,
        failed_attempts: int,
        locked_until: datetime | None,
    ) -> User:
        user.failed_login_attempts = failed_attempts
        user.locked_until = locked_until
        await self.session.flush()
        return user

    async def update(
        self,
        user: User,
        *,
        name: str | None = None,
        role: UserRole | None = None,
        is_active: bool | None = None,
    ) -> User:
        if name is not None:
            user.name = name
        if role is not None:
            user.role = role
        if is_active is not None:
            user.is_active = is_active
        await self.session.flush()
        return user

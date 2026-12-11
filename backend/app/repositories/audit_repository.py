from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import AuditLog
from app.models.user import User


class AuditRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def log_event(
        self,
        *,
        clinic_id: uuid.UUID,
        user_id: uuid.UUID | None,
        action: str,
        entity: str,
        entity_id: str,
        ip: str | None = None,
    ) -> AuditLog:
        entry = AuditLog(
            clinic_id=clinic_id,
            user_id=user_id,
            action=action,
            entity=entity,
            entity_id=entity_id,
            ip=ip,
        )
        self.session.add(entry)
        await self.session.flush()
        return entry

    async def list_logs(
        self,
        clinic_id: uuid.UUID,
        *,
        entity: str | None = None,
        entity_id: str | None = None,
        action: str | None = None,
        user_id: uuid.UUID | None = None,
        page: int = 1,
        page_size: int = 25,
    ) -> tuple[list[tuple[AuditLog, str | None, str | None]], int]:
        base = (
            select(
                AuditLog,
                User.name.label("user_name"),
                User.email.label("user_email"),
            )
            .outerjoin(User, AuditLog.user_id == User.id)
            .where(AuditLog.clinic_id == clinic_id)
        )
        if entity:
            base = base.where(AuditLog.entity == entity.strip())
        if entity_id:
            base = base.where(AuditLog.entity_id == entity_id.strip())
        if action:
            base = base.where(AuditLog.action == action.strip().upper())
        if user_id:
            base = base.where(AuditLog.user_id == user_id)

        count_stmt = select(func.count()).select_from(base.subquery())
        total = (await self.session.execute(count_stmt)).scalar_one()

        stmt = (
            base.order_by(AuditLog.timestamp.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = (await self.session.execute(stmt)).all()
        return [(r[0], r[1], r[2]) for r in rows], int(total)

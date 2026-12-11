from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.audit_repository import AuditRepository
from app.schemas.audit import AuditLogResponse
from app.schemas.common import PaginatedResponse, PaginationMeta


class AuditService:
    def __init__(self, session: AsyncSession) -> None:
        self.audit = AuditRepository(session)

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
    ) -> PaginatedResponse[AuditLogResponse]:
        rows, total = await self.audit.list_logs(
            clinic_id,
            entity=entity,
            entity_id=entity_id,
            action=action,
            user_id=user_id,
            page=page,
            page_size=page_size,
        )
        items = [
            AuditLogResponse(
                id=log.id,
                clinic_id=log.clinic_id,
                user_id=log.user_id,
                user_name=user_name,
                user_email=user_email,
                action=log.action,
                entity=log.entity,
                entity_id=log.entity_id,
                timestamp=log.timestamp,
                ip=log.ip,
            )
            for log, user_name, user_email in rows
        ]
        return PaginatedResponse[AuditLogResponse](
            items=items,
            meta=PaginationMeta.from_total(page=page, page_size=page_size, total=total),
        )

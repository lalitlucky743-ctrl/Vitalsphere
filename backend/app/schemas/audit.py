from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    clinic_id: uuid.UUID
    user_id: uuid.UUID | None
    user_name: str | None = None
    user_email: str | None = None
    action: str
    entity: str
    entity_id: str
    timestamp: datetime
    ip: str | None

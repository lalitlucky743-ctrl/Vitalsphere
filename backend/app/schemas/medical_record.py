from __future__ import annotations

import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.medical_record import MedicalRecordType


class MedicalRecordCreateRequest(BaseModel):
    type: MedicalRecordType
    title: str = Field(min_length=2, max_length=200)
    notes: str | None = Field(default=None, max_length=2000)
    started_at: date | None = None

    @field_validator("title")
    @classmethod
    def strip_title(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Title must be at least 2 characters.")
        return cleaned

    @field_validator("notes")
    @classmethod
    def strip_notes(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class MedicalRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    clinic_id: uuid.UUID
    patient_id: uuid.UUID
    type: MedicalRecordType
    title: str
    notes: str | None
    started_at: date | None
    created_at: datetime

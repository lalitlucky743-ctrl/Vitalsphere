from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.appointment import AppointmentStatus
from app.models.user import UserRole


class DoctorSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    role: UserRole


class AppointmentCreateRequest(BaseModel):
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    start_time: datetime
    end_time: datetime
    reason: str = Field(min_length=2, max_length=300)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Reason must be at least 2 characters.")
        return cleaned

    @model_validator(mode="after")
    def check_time_order(self) -> AppointmentCreateRequest:
        if self.end_time <= self.start_time:
            raise ValueError("Appointment end_time must be after start_time.")
        return self


class AppointmentUpdateRequest(BaseModel):
    doctor_id: uuid.UUID | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    status: AppointmentStatus | None = None
    reason: str | None = Field(default=None, min_length=2, max_length=300)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Reason must be at least 2 characters.")
        return cleaned


class AppointmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    clinic_id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    patient_name: str
    patient_code: str
    doctor_name: str
    start_time: datetime
    end_time: datetime
    status: AppointmentStatus
    reason: str
    notes: str | None
    created_at: datetime

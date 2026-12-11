from __future__ import annotations

import re
import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

PATIENT_CODE_RE = re.compile(r"^[A-Za-z0-9_-]{2,32}$")
PHONE_RE = re.compile(r"^[+0-9()\-\s]{6,32}$")


class EmergencyContactSchema(BaseModel):
    name: str = Field(min_length=2, max_length=140)
    relationship: str = Field(min_length=2, max_length=80)
    phone: str = Field(min_length=6, max_length=32)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        cleaned = v.strip()
        if not PHONE_RE.match(cleaned):
            raise ValueError("Invalid emergency contact phone format.")
        return cleaned


class PatientCreateRequest(BaseModel):
    code: str | None = Field(default=None, max_length=32)
    name: str = Field(min_length=2, max_length=160)
    gender: Literal["male", "female", "non_binary", "other"]
    date_of_birth: date
    city: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=6, max_length=32)
    height_m: float | None = Field(default=None, gt=0.3, le=2.8)
    weight_kg: float | None = Field(default=None, gt=0.5, le=500.0)
    emergency_contact: EmergencyContactSchema | None = None

    @field_validator("code")
    @classmethod
    def validate_code(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().upper()
        if not PATIENT_CODE_RE.match(cleaned):
            raise ValueError("Patient code must be 2-32 alphanumeric/dash/underscore characters.")
        return cleaned

    @field_validator("name", "city")
    @classmethod
    def strip_text(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 characters.")
        return cleaned

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        cleaned = v.strip()
        if not PHONE_RE.match(cleaned):
            raise ValueError("Invalid phone number format.")
        return cleaned

    @field_validator("date_of_birth")
    @classmethod
    def validate_dob(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("Date of birth cannot be in the future.")
        if v.year < 1900:
            raise ValueError("Date of birth must be after 1900.")
        return v


class PatientUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    gender: Literal["male", "female", "non_binary", "other"] | None = None
    date_of_birth: date | None = None
    city: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=6, max_length=32)
    height_m: float | None = Field(default=None, gt=0.3, le=2.8)
    weight_kg: float | None = Field(default=None, gt=0.5, le=500.0)
    emergency_contact: EmergencyContactSchema | None = None

    @field_validator("name", "city")
    @classmethod
    def strip_text(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 characters.")
        return cleaned

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not PHONE_RE.match(cleaned):
            raise ValueError("Invalid phone number format.")
        return cleaned

    @field_validator("date_of_birth")
    @classmethod
    def validate_dob(cls, v: date | None) -> date | None:
        if v is None:
            return None
        if v > date.today():
            raise ValueError("Date of birth cannot be in the future.")
        if v.year < 1900:
            raise ValueError("Date of birth must be after 1900.")
        return v


class PatientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    clinic_id: uuid.UUID
    code: str
    name: str
    gender: str
    date_of_birth: date
    age: int
    city: str
    phone: str
    height_m: float | None
    weight_kg: float | None
    bmi: float | None
    emergency_contact: dict | None
    created_at: datetime
    updated_at: datetime

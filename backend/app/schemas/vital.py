from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


class VitalCreateRequest(BaseModel):
    recorded_at: datetime | None = None
    systolic: int | None = Field(default=None, ge=40, le=300)
    diastolic: int | None = Field(default=None, ge=20, le=200)
    heart_rate: int | None = Field(default=None, ge=20, le=260)
    cholesterol: float | None = Field(default=None, gt=0, le=1000)
    blood_sugar: float | None = Field(default=None, gt=0, le=1500)
    weight_kg: float | None = Field(default=None, gt=0.5, le=500)

    @model_validator(mode="after")
    def require_at_least_one_metric(self) -> VitalCreateRequest:
        metrics = [
            self.systolic,
            self.diastolic,
            self.heart_rate,
            self.cholesterol,
            self.blood_sugar,
            self.weight_kg,
        ]
        if all(value is None for value in metrics):
            raise ValueError("Provide at least one vital measurement.")
        if (self.systolic is None) != (self.diastolic is None):
            raise ValueError("Provide both systolic and diastolic blood pressure values.")
        if self.systolic is not None and self.diastolic is not None and self.systolic <= self.diastolic:
            raise ValueError("Systolic pressure must be higher than diastolic pressure.")
        return self


class VitalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    clinic_id: uuid.UUID
    patient_id: uuid.UUID
    recorded_by: uuid.UUID | None
    recorded_at: datetime
    systolic: int | None
    diastolic: int | None
    heart_rate: int | None
    cholesterol: float | None
    blood_sugar: float | None
    weight_kg: float | None

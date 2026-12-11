from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class LabelCountItem(BaseModel):
    label: str
    count: int


class GrowthPoint(BaseModel):
    period: str
    count: int


class ActivitySummaryItem(BaseModel):
    id: str
    action: str
    entity: str
    timestamp: datetime
    actor_name: str | None = None


class AnalyticsOverviewResponse(BaseModel):
    disclaimer: str = "Population statistics only; not a clinical or diagnostic assessment."
    total_patients: int
    appointments_today: int
    upcoming_appointments: int
    total_vitals_readings: int
    average_bmi: float | None
    average_heart_rate: float | None
    patient_growth: list[GrowthPoint]
    recent_activity: list[ActivitySummaryItem]


class AnalyticsDemographicsResponse(BaseModel):
    disclaimer: str = "Population statistics only; not a clinical or diagnostic assessment."
    by_gender: list[LabelCountItem]
    by_city: list[LabelCountItem]
    bmi_distribution: list[LabelCountItem]
    age_distribution: list[LabelCountItem]


class VitalsTrendPoint(BaseModel):
    period: str
    avg_systolic: float | None
    avg_diastolic: float | None
    avg_heart_rate: float | None
    avg_blood_sugar: float | None
    avg_cholesterol: float | None
    reading_count: int


class AnalyticsVitalsTrendsResponse(BaseModel):
    disclaimer: str = "Aggregated vital sign statistics only; not a clinical or diagnostic assessment."
    series: list[VitalsTrendPoint]

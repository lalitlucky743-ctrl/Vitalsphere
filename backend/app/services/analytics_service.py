from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.analytics_repository import AnalyticsRepository
from app.schemas.analytics import (
    AnalyticsDemographicsResponse,
    AnalyticsOverviewResponse,
    AnalyticsVitalsTrendsResponse,
)


class AnalyticsService:
    def __init__(self, session: AsyncSession) -> None:
        self.repo = AnalyticsRepository(session)

    async def get_overview(
        self,
        clinic_id: uuid.UUID,
        *,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        gender: str | None = None,
        city: str | None = None,
    ) -> AnalyticsOverviewResponse:
        data = await self.repo.get_overview_metrics(
            clinic_id,
            date_from=date_from,
            date_to=date_to,
            gender=gender,
            city=city,
        )
        return AnalyticsOverviewResponse(**data)

    async def get_demographics(
        self,
        clinic_id: uuid.UUID,
        *,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        gender: str | None = None,
        city: str | None = None,
    ) -> AnalyticsDemographicsResponse:
        data = await self.repo.get_demographics(
            clinic_id,
            date_from=date_from,
            date_to=date_to,
            gender=gender,
            city=city,
        )
        return AnalyticsDemographicsResponse(**data)

    async def get_vitals_trends(
        self,
        clinic_id: uuid.UUID,
        *,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        gender: str | None = None,
        city: str | None = None,
    ) -> AnalyticsVitalsTrendsResponse:
        series = await self.repo.get_vitals_trends(
            clinic_id,
            date_from=date_from,
            date_to=date_to,
            gender=gender,
            city=city,
        )
        return AnalyticsVitalsTrendsResponse(series=series)

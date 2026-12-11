from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db_session
from app.models.user import User
from app.schemas.analytics import (
    AnalyticsDemographicsResponse,
    AnalyticsOverviewResponse,
    AnalyticsVitalsTrendsResponse,
)
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
async def analytics_overview(
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    gender: str | None = Query(default=None, max_length=32),
    city: str | None = Query(default=None, max_length=120),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AnalyticsOverviewResponse:
    service = AnalyticsService(session)
    return await service.get_overview(
        current_user.clinic_id,
        date_from=date_from,
        date_to=date_to,
        gender=gender,
        city=city,
    )


@router.get("/demographics", response_model=AnalyticsDemographicsResponse)
async def analytics_demographics(
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    gender: str | None = Query(default=None, max_length=32),
    city: str | None = Query(default=None, max_length=120),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AnalyticsDemographicsResponse:
    service = AnalyticsService(session)
    return await service.get_demographics(
        current_user.clinic_id,
        date_from=date_from,
        date_to=date_to,
        gender=gender,
        city=city,
    )


@router.get("/vitals-trends", response_model=AnalyticsVitalsTrendsResponse)
async def analytics_vitals_trends(
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    gender: str | None = Query(default=None, max_length=32),
    city: str | None = Query(default=None, max_length=120),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AnalyticsVitalsTrendsResponse:
    service = AnalyticsService(session)
    return await service.get_vitals_trends(
        current_user.clinic_id,
        date_from=date_from,
        date_to=date_to,
        gender=gender,
        city=city,
    )

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import Date, cast, case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.appointment import Appointment, AppointmentStatus
from app.models.audit_log import AuditLog
from app.models.patient import Patient
from app.models.user import User
from app.models.vital import Vital


class AnalyticsRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    def _dialect_name(self) -> str:
        bind = self.session.get_bind()
        return bind.dialect.name if bind is not None else "sqlite"

    def _month_expr(self, column):
        if self._dialect_name() == "postgresql":
            return func.to_char(column, "YYYY-MM")
        return func.strftime("%Y-%m", column)

    def _apply_patient_filters(
        self,
        stmt,
        *,
        clinic_id: uuid.UUID,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        gender: str | None = None,
        city: str | None = None,
    ):
        stmt = stmt.where(Patient.clinic_id == clinic_id, Patient.deleted_at.is_(None))
        if date_from is not None:
            stmt = stmt.where(Patient.created_at >= date_from)
        if date_to is not None:
            stmt = stmt.where(Patient.created_at <= date_to)
        if gender:
            stmt = stmt.where(Patient.gender == gender.strip())
        if city:
            stmt = stmt.where(Patient.city.ilike(city.strip()))
        return stmt

    async def get_overview_metrics(
        self,
        clinic_id: uuid.UUID,
        *,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        gender: str | None = None,
        city: str | None = None,
    ) -> dict:
        # 1. Patient count & average BMI in SQL
        bmi_expr = case(
            (
                (Patient.height_m.is_not(None))
                & (Patient.weight_kg.is_not(None))
                & (Patient.height_m > 0),
                Patient.weight_kg / (Patient.height_m * Patient.height_m),
            ),
            else_=None,
        )
        p_stmt = self._apply_patient_filters(
            select(
                func.count(Patient.id),
                func.avg(bmi_expr),
            ),
            clinic_id=clinic_id,
            date_from=date_from,
            date_to=date_to,
            gender=gender,
            city=city,
        )
        p_row = (await self.session.execute(p_stmt)).one()
        total_patients = int(p_row[0] or 0)
        avg_bmi = round(float(p_row[1]), 2) if p_row[1] is not None else None

        # 2. Today & upcoming appointments in SQL
        now = datetime.now(timezone.utc)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timedelta(days=1)

        appt_today_stmt = select(func.count(Appointment.id)).where(
            Appointment.clinic_id == clinic_id,
            Appointment.start_time >= today_start,
            Appointment.start_time < today_end,
            Appointment.status != AppointmentStatus.CANCELLED,
        )
        appointments_today = int((await self.session.execute(appt_today_stmt)).scalar_one() or 0)

        upcoming_stmt = select(func.count(Appointment.id)).where(
            Appointment.clinic_id == clinic_id,
            Appointment.start_time >= now,
            Appointment.status == AppointmentStatus.SCHEDULED,
        )
        upcoming_appointments = int((await self.session.execute(upcoming_stmt)).scalar_one() or 0)

        # 3. Vitals count & average heart rate in SQL
        v_stmt = (
            select(
                func.count(Vital.id),
                func.avg(Vital.heart_rate),
            )
            .join(Patient, Vital.patient_id == Patient.id)
            .where(
                Vital.clinic_id == clinic_id,
                Patient.deleted_at.is_(None),
            )
        )
        if gender:
            v_stmt = v_stmt.where(Patient.gender == gender.strip())
        if city:
            v_stmt = v_stmt.where(Patient.city.ilike(city.strip()))
        if date_from is not None:
            v_stmt = v_stmt.where(Vital.recorded_at >= date_from)
        if date_to is not None:
            v_stmt = v_stmt.where(Vital.recorded_at <= date_to)

        v_row = (await self.session.execute(v_stmt)).one()
        total_vitals_readings = int(v_row[0] or 0)
        avg_heart_rate = round(float(v_row[1]), 1) if v_row[1] is not None else None

        # 4. Monthly patient growth in SQL
        month_col = self._month_expr(Patient.created_at).label("period")
        growth_stmt = (
            self._apply_patient_filters(
                select(month_col, func.count(Patient.id)),
                clinic_id=clinic_id,
                date_from=date_from,
                date_to=date_to,
                gender=gender,
                city=city,
            )
            .group_by(month_col)
            .order_by(month_col.asc())
        )
        growth_rows = (await self.session.execute(growth_stmt)).all()
        patient_growth = [
            {"period": str(row[0]), "count": int(row[1])} for row in growth_rows if row[0]
        ]

        # 5. Recent non-sensitive activity summary
        act_stmt = (
            select(AuditLog.id, AuditLog.action, AuditLog.entity, AuditLog.timestamp, User.name)
            .outerjoin(User, AuditLog.user_id == User.id)
            .where(AuditLog.clinic_id == clinic_id)
            .order_by(AuditLog.timestamp.desc())
            .limit(8)
        )
        act_rows = (await self.session.execute(act_stmt)).all()
        recent_activity = [
            {
                "id": str(r[0]),
                "action": r[1],
                "entity": r[2],
                "timestamp": r[3],
                "actor_name": r[4],
            }
            for r in act_rows
        ]

        return {
            "total_patients": total_patients,
            "appointments_today": appointments_today,
            "upcoming_appointments": upcoming_appointments,
            "total_vitals_readings": total_vitals_readings,
            "average_bmi": avg_bmi,
            "average_heart_rate": avg_heart_rate,
            "patient_growth": patient_growth,
            "recent_activity": recent_activity,
        }

    async def get_demographics(
        self,
        clinic_id: uuid.UUID,
        *,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        gender: str | None = None,
        city: str | None = None,
    ) -> dict:
        # By gender
        g_stmt = (
            self._apply_patient_filters(
                select(Patient.gender, func.count(Patient.id)),
                clinic_id=clinic_id,
                date_from=date_from,
                date_to=date_to,
                gender=gender,
                city=city,
            )
            .group_by(Patient.gender)
            .order_by(func.count(Patient.id).desc())
        )
        by_gender = [
            {"label": str(row[0]), "count": int(row[1])}
            for row in (await self.session.execute(g_stmt)).all()
        ]

        # By city (top 12)
        c_stmt = (
            self._apply_patient_filters(
                select(Patient.city, func.count(Patient.id)),
                clinic_id=clinic_id,
                date_from=date_from,
                date_to=date_to,
                gender=gender,
                city=city,
            )
            .group_by(Patient.city)
            .order_by(func.count(Patient.id).desc())
            .limit(12)
        )
        by_city = [
            {"label": str(row[0]), "count": int(row[1])}
            for row in (await self.session.execute(c_stmt)).all()
        ]

        # BMI bands via SQL CASE
        bmi_val = Patient.weight_kg / (Patient.height_m * Patient.height_m)
        bmi_band = case(
            (
                (Patient.height_m.is_(None))
                | (Patient.weight_kg.is_(None))
                | (Patient.height_m <= 0),
                "Unrecorded",
            ),
            (bmi_val < 18.5, "Underweight (<18.5)"),
            (bmi_val < 25.0, "Normal (18.5-24.9)"),
            (bmi_val < 30.0, "Overweight (25-29.9)"),
            else_="Obese (30+)",
        ).label("band")

        bmi_stmt = self._apply_patient_filters(
            select(bmi_band, func.count(Patient.id)),
            clinic_id=clinic_id,
            date_from=date_from,
            date_to=date_to,
            gender=gender,
            city=city,
        ).group_by(bmi_band)
        bmi_counts = {str(r[0]): int(r[1]) for r in (await self.session.execute(bmi_stmt)).all()}
        bmi_order = [
            "Underweight (<18.5)",
            "Normal (18.5-24.9)",
            "Overweight (25-29.9)",
            "Obese (30+)",
            "Unrecorded",
        ]
        bmi_distribution = [
            {"label": band, "count": bmi_counts.get(band, 0)}
            for band in bmi_order
            if bmi_counts.get(band, 0) > 0
        ]

        # Age brackets via SQL date comparisons (100% portable across PostgreSQL & SQLite)
        today = date.today()
        cutoff_18 = date(today.year - 18, today.month, min(today.day, 28))
        cutoff_35 = date(today.year - 35, today.month, min(today.day, 28))
        cutoff_50 = date(today.year - 50, today.month, min(today.day, 28))
        cutoff_65 = date(today.year - 65, today.month, min(today.day, 28))

        age_band = case(
            (Patient.date_of_birth > cutoff_18, "0-17"),
            (Patient.date_of_birth > cutoff_35, "18-34"),
            (Patient.date_of_birth > cutoff_50, "35-49"),
            (Patient.date_of_birth > cutoff_65, "50-64"),
            else_="65+",
        ).label("bracket")

        age_stmt = self._apply_patient_filters(
            select(age_band, func.count(Patient.id)),
            clinic_id=clinic_id,
            date_from=date_from,
            date_to=date_to,
            gender=gender,
            city=city,
        ).group_by(age_band)
        age_counts = {str(r[0]): int(r[1]) for r in (await self.session.execute(age_stmt)).all()}
        age_distribution = [
            {"label": bracket, "count": age_counts.get(bracket, 0)}
            for bracket in ("0-17", "18-34", "35-49", "50-64", "65+")
            if age_counts.get(bracket, 0) > 0
        ]

        return {
            "by_gender": by_gender,
            "by_city": by_city,
            "bmi_distribution": bmi_distribution,
            "age_distribution": age_distribution,
        }

    async def get_vitals_trends(
        self,
        clinic_id: uuid.UUID,
        *,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        gender: str | None = None,
        city: str | None = None,
    ) -> list[dict]:
        period_col = cast(Vital.recorded_at, Date).label("period")
        stmt = (
            select(
                period_col,
                func.avg(Vital.systolic),
                func.avg(Vital.diastolic),
                func.avg(Vital.heart_rate),
                func.avg(Vital.blood_sugar),
                func.avg(Vital.cholesterol),
                func.count(Vital.id),
            )
            .join(Patient, Vital.patient_id == Patient.id)
            .where(
                Vital.clinic_id == clinic_id,
                Patient.deleted_at.is_(None),
            )
        )
        if date_from is not None:
            stmt = stmt.where(Vital.recorded_at >= date_from)
        if date_to is not None:
            stmt = stmt.where(Vital.recorded_at <= date_to)
        if gender:
            stmt = stmt.where(Patient.gender == gender.strip())
        if city:
            stmt = stmt.where(Patient.city.ilike(city.strip()))

        stmt = stmt.group_by(period_col).order_by(period_col.asc()).limit(90)
        rows = (await self.session.execute(stmt)).all()

        return [
            {
                "period": str(r[0]),
                "avg_systolic": round(float(r[1]), 1) if r[1] is not None else None,
                "avg_diastolic": round(float(r[2]), 1) if r[2] is not None else None,
                "avg_heart_rate": round(float(r[3]), 1) if r[3] is not None else None,
                "avg_blood_sugar": round(float(r[4]), 1) if r[4] is not None else None,
                "avg_cholesterol": round(float(r[5]), 1) if r[5] is not None else None,
                "reading_count": int(r[6]),
            }
            for r in rows
        ]

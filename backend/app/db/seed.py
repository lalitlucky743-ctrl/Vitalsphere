"""Dev-only seed script: creates ONE demo clinic and ONE admin user.

Never run in production. Requires SEED_ADMIN_PASSWORD in environment.
"""
from __future__ import annotations

import asyncio
import os
import sys

from app.core.config import get_settings
from app.core.security import hash_password, validate_password_strength
from app.db.session import AsyncSessionLocal
from app.models.user import UserRole
from app.repositories.clinic_repository import ClinicRepository
from app.repositories.user_repository import UserRepository


async def seed_dev_clinic() -> None:
    settings = get_settings()
    if settings.APP_ENV != "development":
        raise RuntimeError("Seed script may only run when APP_ENV=development.")

    admin_email = os.getenv("SEED_ADMIN_EMAIL", "admin@vitalsphere.dev").strip().lower()
    admin_password = os.getenv("SEED_ADMIN_PASSWORD", "").strip()
    if not admin_password:
        raise RuntimeError(
            "SEED_ADMIN_PASSWORD environment variable is required to run dev seeding."
        )

    policy_error = validate_password_strength(admin_password)
    if policy_error:
        raise RuntimeError(f"SEED_ADMIN_PASSWORD does not meet password policy: {policy_error}")

    async with AsyncSessionLocal() as session:
        users = UserRepository(session)
        clinics = ClinicRepository(session)

        existing = await users.get_by_email(admin_email)
        if existing is not None:
            print(f"[DEV SEED] Admin user '{admin_email}' already exists. Skipping.")
            return

        clinic = await clinics.create(name="VitalSphere Demo Clinic (Dev Only)")
        await users.create(
            clinic_id=clinic.id,
            name="Dev Clinic Admin",
            email=admin_email,
            password_hash=hash_password(admin_password),
            role=UserRole.ADMIN,
            is_active=True,
        )
        await session.commit()
        print(
            f"[DEV SEED] Created dev-only clinic '{clinic.name}' (id={clinic.id}) "
            f"and admin '{admin_email}'."
        )


if __name__ == "__main__":
    try:
        asyncio.run(seed_dev_clinic())
    except Exception as exc:
        print(f"[DEV SEED] Error: {exc}", file=sys.stderr)
        sys.exit(1)

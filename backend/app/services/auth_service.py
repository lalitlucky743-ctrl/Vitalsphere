from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AccountLockedError, ConflictError, UnauthorizedError
from app.core.logging import logger
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.models.clinic import Clinic
from app.models.user import User, UserRole
from app.repositories.audit_repository import AuditRepository
from app.repositories.clinic_repository import ClinicRepository
from app.repositories.refresh_token_repository import RefreshTokenRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    AuthTokenResponse,
    ClinicSummary,
    LoginRequest,
    RegisterClinicRequest,
    UserProfile,
)


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class AuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.clinics = ClinicRepository(session)
        self.users = UserRepository(session)
        self.refresh_tokens = RefreshTokenRepository(session)
        self.audit = AuditRepository(session)
        self.settings = get_settings()

    def _build_user_profile(self, user: User, clinic: Clinic | None) -> UserProfile:
        return UserProfile(
            id=user.id,
            clinic_id=user.clinic_id,
            name=user.name,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            created_at=user.created_at,
            clinic=ClinicSummary.model_validate(clinic) if clinic else None,
        )

    async def _issue_session_tokens(
        self,
        *,
        user: User,
        clinic: Clinic | None,
    ) -> tuple[AuthTokenResponse, str]:
        access_token = create_access_token(
            user_id=user.id,
            clinic_id=user.clinic_id,
            role=user.role.value,
        )
        raw_refresh = generate_refresh_token()
        expires_at = datetime.now(timezone.utc) + timedelta(
            days=self.settings.REFRESH_TOKEN_EXPIRE_DAYS
        )
        await self.refresh_tokens.create(
            clinic_id=user.clinic_id,
            user_id=user.id,
            token_hash=hash_refresh_token(raw_refresh),
            expires_at=expires_at,
        )
        response = AuthTokenResponse(
            access_token=access_token,
            expires_in=self.settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=self._build_user_profile(user, clinic),
        )
        return response, raw_refresh

    async def register_clinic(
        self,
        payload: RegisterClinicRequest,
        *,
        ip: str | None = None,
    ) -> tuple[AuthTokenResponse, str]:
        existing = await self.users.get_by_email(payload.email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.", code="EMAIL_EXISTS")

        clinic = await self.clinics.create(name=payload.clinic_name)
        user = await self.users.create(
            clinic_id=clinic.id,
            name=payload.admin_name,
            email=payload.email,
            password_hash=hash_password(payload.password),
            role=UserRole.ADMIN,
            is_active=True,
        )
        await self.audit.log_event(
            clinic_id=clinic.id,
            user_id=user.id,
            action="REGISTER_CLINIC",
            entity="clinic",
            entity_id=str(clinic.id),
            ip=ip,
        )
        token_response, raw_refresh = await self._issue_session_tokens(user=user, clinic=clinic)
        await self.session.commit()
        logger.info("Registered new clinic clinic_id=%s", clinic.id)
        return token_response, raw_refresh

    async def login(
        self,
        payload: LoginRequest,
        *,
        ip: str | None = None,
    ) -> tuple[AuthTokenResponse, str]:
        user = await self.users.get_by_email(payload.email)
        if user is None:
            raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")

        if not user.is_active:
            raise UnauthorizedError("Account is inactive.", code="ACCOUNT_INACTIVE")

        now = datetime.now(timezone.utc)
        if user.locked_until is not None and _ensure_utc(user.locked_until) > now:
            raise AccountLockedError(
                "Account temporarily locked after repeated failed login attempts."
            )

        if not verify_password(payload.password, user.password_hash):
            attempts = user.failed_login_attempts + 1
            locked_until = None
            if attempts >= self.settings.LOGIN_MAX_ATTEMPTS:
                locked_until = now + timedelta(minutes=self.settings.LOGIN_LOCKOUT_MINUTES)
                attempts = 0
            await self.users.update_login_state(
                user,
                failed_attempts=attempts,
                locked_until=locked_until,
            )
            await self.audit.log_event(
                clinic_id=user.clinic_id,
                user_id=user.id,
                action="LOGIN_FAILED",
                entity="user",
                entity_id=str(user.id),
                ip=ip,
            )
            await self.session.commit()
            if locked_until is not None:
                raise AccountLockedError(
                    "Account locked due to too many failed login attempts. Try again later."
                )
            raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")

        await self.users.update_login_state(user, failed_attempts=0, locked_until=None)
        clinic = await self.clinics.get_by_id(user.clinic_id)
        await self.audit.log_event(
            clinic_id=user.clinic_id,
            user_id=user.id,
            action="LOGIN",
            entity="user",
            entity_id=str(user.id),
            ip=ip,
        )
        token_response, raw_refresh = await self._issue_session_tokens(user=user, clinic=clinic)
        await self.session.commit()
        return token_response, raw_refresh

    async def refresh(
        self,
        raw_refresh_token: str | None,
        *,
        ip: str | None = None,
    ) -> tuple[AuthTokenResponse, str]:
        if not raw_refresh_token:
            raise UnauthorizedError("Refresh token missing.", code="MISSING_REFRESH_TOKEN")

        token_hash = hash_refresh_token(raw_refresh_token)
        stored = await self.refresh_tokens.get_by_token_hash(token_hash)
        if stored is None:
            raise UnauthorizedError("Invalid refresh token.", code="INVALID_REFRESH_TOKEN")

        now = datetime.now(timezone.utc)
        if stored.revoked_at is not None:
            # Refresh token reuse detected -> revoke all active tokens for this user
            await self.refresh_tokens.revoke_all_for_user(
                clinic_id=stored.clinic_id,
                user_id=stored.user_id,
                revoked_at=now,
            )
            await self.session.commit()
            raise UnauthorizedError("Refresh token has been revoked.", code="REVOKED_REFRESH_TOKEN")

        if _ensure_utc(stored.expires_at) <= now:
            await self.refresh_tokens.revoke(stored, now)
            await self.session.commit()
            raise UnauthorizedError("Refresh token expired.", code="EXPIRED_REFRESH_TOKEN")

        user = await self.users.get_by_id(stored.clinic_id, stored.user_id)
        if user is None or not user.is_active:
            await self.refresh_tokens.revoke(stored, now)
            await self.session.commit()
            raise UnauthorizedError("Account unavailable.", code="ACCOUNT_INACTIVE")

        await self.refresh_tokens.revoke(stored, now)
        clinic = await self.clinics.get_by_id(user.clinic_id)
        token_response, new_raw_refresh = await self._issue_session_tokens(user=user, clinic=clinic)
        await self.audit.log_event(
            clinic_id=user.clinic_id,
            user_id=user.id,
            action="TOKEN_REFRESH",
            entity="user",
            entity_id=str(user.id),
            ip=ip,
        )
        await self.session.commit()
        return token_response, new_raw_refresh

    async def logout(self, raw_refresh_token: str | None, *, ip: str | None = None) -> None:
        if not raw_refresh_token:
            return
        stored = await self.refresh_tokens.get_by_token_hash(
            hash_refresh_token(raw_refresh_token)
        )
        if stored is not None and stored.revoked_at is None:
            now = datetime.now(timezone.utc)
            await self.refresh_tokens.revoke(stored, now)
            await self.audit.log_event(
                clinic_id=stored.clinic_id,
                user_id=stored.user_id,
                action="LOGOUT",
                entity="user",
                entity_id=str(stored.user_id),
                ip=ip,
            )
            await self.session.commit()

    async def get_me(self, *, user_id: uuid.UUID, clinic_id: uuid.UUID) -> UserProfile:
        user = await self.users.get_by_id(clinic_id, user_id)
        if user is None or not user.is_active:
            raise UnauthorizedError("Authenticated user not found.")
        clinic = await self.clinics.get_by_id(clinic_id)
        return self._build_user_profile(user, clinic)

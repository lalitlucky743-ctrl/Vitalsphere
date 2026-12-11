# Security Architecture & Compliance Readiness (VitalSphere 3D / Medora)

> **Important Notice**: VitalSphere 3D implements strong engineering security controls, but **does not claim HIPAA, HITECH, or GDPR certification**. A formal compliance audit and organizational controls are required before processing real protected health information (PHI).

## Implemented Measures (Phase 1)

1. **Multi-Tenant Data Isolation**
   - Every clinical table (`users`, `patients`, `vitals`, `medical_records`, `appointments`, `audit_logs`, `refresh_tokens`) includes a non-null `clinic_id` foreign key.
   - All repository queries explicitly scope reads and writes by the authenticated user's `clinic_id` extracted from the verified JWT.

2. **Authentication & Token Hygiene**
   - Passwords are hashed with **Argon2** (`passlib[argon2]`) and validated against minimum complexity rules (length >= 10, upper, lower, digit, special character).
   - Short-lived JWT access tokens (default 15 minutes) are returned for in-memory client storage only (never `localStorage` or `sessionStorage`).
   - Refresh tokens are cryptographically random, stored as SHA-256 hashes in the database, transmitted exclusively in `HttpOnly` cookies scoped to `/api/v1/auth`, and rotated on every `/auth/refresh` call with reuse detection that revokes all active user sessions on replay.

3. **Brute-Force & Abuse Protections**
   - Login endpoints enforce IP rate limiting via `slowapi`.
   - Accounts automatically lock (`423 ACCOUNT_LOCKED`) after `LOGIN_MAX_ATTEMPTS` (default 5) consecutive invalid password attempts.

4. **Role-Based Access Control (RBAC)**
   - Enforced on the server via FastAPI dependency guards (`require_roles`).
   - Example: `nurse` users cannot soft-delete patients (`DELETE /api/v1/patients/{id}`); only `admin` users can list, create, or modify clinic staff (`GET/POST/PUT /api/v1/users`).

5. **Input Validation, Query Safety & Headers**
   - Strict Pydantic v2 schemas validate all inputs, dates, phone numbers, and patient codes.
   - All database access uses parameterized SQLAlchemy 2.0 queries.
   - CSV export neutralizes spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
   - Explicit CORS allowlist (`CORS_ORIGINS`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Cache-Control: no-store` on API routes.
   - Server logs omit patient PII, clinical values, passwords, and tokens.

6. **Audit Trail**
   - Every clinic registration, login, failed login, token refresh, logout, patient view/create/update/soft-delete/CSV export, vitals/records/appointment change, and user mutation writes a record to `audit_logs`.

7. **Development Open-Workspace Guardrail**
   - When login/registration is temporarily disabled in development (`AUTH_BYPASS=true` on backend, `VITE_AUTH_REQUIRED=false` on frontend), FastAPI still enforces `clinic_id` tenancy and `audit_logs` attribution via a dedicated workspace tenant record.
   - `Settings.validate_production_settings()` explicitly refuses to boot if `APP_ENV=production` is ever combined with `AUTH_BYPASS=true`.

## Known Gaps & Formal Audit Requirements

Before production clinical deployment or HIPAA/GDPR compliance attestation, the following must be implemented and audited:
- **Re-enable Authentication Gate**: Set `AUTH_BYPASS=false` and `VITE_AUTH_REQUIRED=true` in all staging and production environments.
- **TLS & Transport Security**: Enforce HTTPS everywhere with HSTS and `COOKIE_SECURE=true` behind a managed TLS terminator.
- **Encryption at Rest & KMS**: Enable disk/column-level encryption for PHI backed by a cloud KMS with key rotation and signed Business Associate Agreements (BAAs).
- **CSRF Token Enforcement**: Add double-submit CSRF tokens or strict `Origin` header validation for state-changing cookie endpoints (`/auth/refresh`, `/auth/logout`) when deployed across origins.
- **Data Retention & Erasure Workflows**: Formal GDPR right-to-erasure / anonymization jobs and configurable audit-log retention policies.
- **MFA & SSO**: Enforce multi-factor authentication (TOTP/WebAuthn) or enterprise SAML/OIDC for all clinical staff.
- **Penetration Testing & Logging SIEM**: Centralized tamper-evident audit log shipping, intrusion alerts, and third-party penetration testing.

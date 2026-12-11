# VitalSphere 3D

Multi-tenant healthcare operations dashboard and educational 3D anatomy workspace built with **React 19 + TypeScript + Vite + React Three Fiber** on the frontend and **FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL/SQLite** on the backend.

> **Medical & Compliance Notices**
> - The interactive **3D Anatomy Explorer** and **Clinic Analytics** views are strictly **educational and statistical** and never diagnose medical conditions or recommend treatment.
> - While strong engineering security controls are implemented (see [docs/SECURITY.md](./docs/SECURITY.md)), this software **does not claim HIPAA, HITECH, or GDPR compliance** without a formal organizational audit.

---

## Architecture

- **Backend (`/backend`)**: Layered FastAPI architecture (`routers -> services -> repositories -> models`) with async SQLAlchemy 2.0, Alembic migrations, Pydantic v2 validation, formula-safe CSV exports, and `clinic_id` tenant isolation on all clinical tables (`clinics`, `users`, `patients`, `vitals`, `medical_records`, `appointments`, `audit_logs`, `refresh_tokens`).
- **Frontend (`/src`)**: Feature-sliced React workspace (`dashboard`, `patients`, `appointments`, `analytics`, `anatomy`, `audit`, `settings`, `auth`) backed by TanStack Query, React Hook Form + Zod, Recharts, Zustand, and lazy-loaded Three.js / React Three Fiber (`HumanAnatomyRig`, `CityAnalytics3D`, `AuthHero3D`) with automatic 2D accessible fallbacks.

### Open Workspace & In-Memory Demo Mode (Default)

By request, **login/registration and live DB calls are bypassed by default** so every view renders immediately with a realistic in-memory clinical dataset—while **all `/backend` FastAPI, SQLAlchemy, Alembic, and PostgreSQL files remain fully intact**:
- Frontend demo dataset: `VITE_USE_API=false` (default — interactive CRUD, vitals, appointments, analytics, audit logs, and 3D anatomy heartbeat all work in memory).
- Frontend auth gate: `VITE_AUTH_REQUIRED=false` (default).
- Backend auth bypass: `AUTH_BYPASS=true` (default in `development`; forbidden in `APP_ENV=production`).

To connect the frontend back to the FastAPI + PostgreSQL database with full authentication, set:
- `AUTH_BYPASS=false` in `backend/.env`
- `VITE_USE_API=true` and `VITE_AUTH_REQUIRED=true` in `.env`

---

## Local Development

### Option A: Docker Compose (Recommended)

```bash
cp .env.example .env
cp backend/.env.example backend/.env
# Edit .env and set POSTGRES_PASSWORD + JWT_SECRET_KEY (>= 32 chars)
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API & Docs: `http://localhost:8000/api/v1/health`

### Option B: Split Local Servers

1. **Backend (FastAPI)**:
   ```bash
   cd backend
   python -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   cp .env.example .env
   alembic upgrade head
   uvicorn app.main:app --reload --port 8000
   ```
2. **Frontend (Vite)**:
   ```bash
   npm install
   npm run dev
   ```
   Vite proxies `/api/*` requests to `http://127.0.0.1:8000` (override with `VITE_BACKEND_URL`).

---

## Testing & Verification

- **Backend unit & API integration tests**:
  ```bash
  cd backend && pytest
  ```
- **Frontend TypeScript check, Vitest unit tests, and build**:
  ```bash
  npm run lint
  npm test
  npm run build
  ```
- **Playwright E2E flows**:
  ```bash
  npx playwright install chromium
  npm run test:e2e
  ```

---

## Production Deployment Checklist

1. Set `APP_ENV=production`, `AUTH_BYPASS=false`, `COOKIE_SECURE=true`, and a >= 32-char random `JWT_SECRET_KEY` in backend environment variables.
2. Set `VITE_AUTH_REQUIRED=true` when building the frontend for multi-clinic production use.
3. Configure `DATABASE_URL` to a managed PostgreSQL instance with TLS and run `alembic upgrade head`.
4. Restrict `CORS_ORIGINS` strictly to your deployed frontend origin(s) and serve behind HTTPS.
5. Complete the compliance gaps listed in [docs/SECURITY.md](./docs/SECURITY.md) before handling real PHI.

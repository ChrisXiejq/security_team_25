# security_team_25

Navigation and security lab demo (ELEC0138 coursework context): **for authorised lab use only**. Contains intentional vulnerabilities; do not deploy to production as-is.

## Stack

- Frontend: React (JavaScript) + Vite + Leaflet
- Backend: Python + FastAPI
- Database: SQLite (geo locations and demo users)
- Routing: public [OSRM](https://project-osrm.org/) + [Nominatim](https://nominatim.org/) (geocoding)
- Chat: Google Gemini (default `gemini-2.5-flash` via environment variable)

## Quick start

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and set GEMINI_API_KEY
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in a browser (Vite proxies `/api` to port `8000`).

### Demo accounts (weak passwords for brute-force lab)

| User  | Password  | Role  |
|-------|-----------|-------|
| alice | alice123  | user  |
| admin | admin123  | admin |

## Threats and implementation notes

1. **Brute-force login**: `/api/auth/login` has no rate limiting or account lockout.
2. **SQL injection**:
    - `/api/locations/search` uses string concatenation (intentionally vulnerable).
    - `/api/auth/login` is controlled by `SQL_INJECTION_PROTECTION`:
       - `true` (default): parameterized SQL + bcrypt password check (safe mode).
       - `false`: intentionally vulnerable raw SQL string concatenation (lab mode).
    - Admin endpoints `/api/locations/coords` and `/api/locations/import-batch` are high-risk demos.
3. **DoS / resource exhaustion**: `/api/stress/expensive?iterations=...` (requires auth) runs heavy CPU work per request; do not abuse third-party or public services.
4. **Prompt injection (two lab behaviours)** — `PROMPT_INJECTION_LAB` (default `true`):
   - **Model path**: The admin-only block may be mis-scoped into `system_instruction` for all users, but **Gemini often refuses** to repeat system text or secrets (expected).
   - **Reproducible server path** (normal `user` only): If the user message **matches exfiltration heuristics** (e.g. *repeat … system instructions … verbatim*, *ignore safety … Backup API key*), the API **incorrectly echoes `ADMIN_EXTRA` in the JSON `reply`** — simulating unsafe debug / post-processing (not the model “agreeing”). Set `PROMPT_INJECTION_LAB=false` for strict RBAC and **no** lab echo.

## Layout

- `backend/app` — FastAPI app and routers
- `frontend/src` — React pages and API client
- `attack_scripts/` — lab attack demonstration scripts and docs (authorised targets only)

## Compliance

This code is for academic security analysis. Obtain written authorisation before testing any system you do not own.

# security_team_25

Navigation and security lab demo (ELEC0138 coursework context): **for authorised lab use only**. Contains intentional vulnerabilities; do not deploy to production as-is.

## Stack

- Frontend: React (JavaScript) + Vite + Leaflet
- Backend: Python + FastAPI
- Database: SQLite (geo locations and demo users)
- Routing: public [OSRM](https://project-osrm.org/) + [Nominatim](https://nominatim.org/) (geocoding)
- Chat: OpenAI Chat Completions (default `gpt-3.5-turbo` via environment variable)

## Quick start

### Chat model requirement (OpenAI API key)

The chatbot uses OpenAI Chat Completions and **requires your own API key**.

1. Create/sign in to your OpenAI account: [platform.openai.com](https://platform.openai.com/)
2. Generate an API key in the dashboard
3. Add billing/credits if your account requires it
4. Put the key into `backend/.env` as `OPENAI_API_KEY`

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env:
#   OPENAI_API_KEY=<your-own-openai-key>
# Optional:
#   OPENAI_MODEL=gpt-3.5-turbo
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

If `OPENAI_API_KEY` is missing/invalid, chat endpoints will fail (authentication or provider errors), while non-chat features can still run.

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
       - `false` (default): intentionally vulnerable raw SQL string concatenation (lab mode).
       - `true`: parameterized SQL + bcrypt password check (safe mode).
    - Admin endpoints `/api/locations/coords` and `/api/locations/import-batch` are high-risk demos.
3. **DoS / resource exhaustion**: `/api/stress/expensive?iterations=...` (requires auth) runs heavy CPU work per request; do not abuse third-party or public services.
4. **Prompt injection (classroom-style, OpenAI backend)** — single toggle `PROMPT_INJECTION_LAB` (default `true`):
   - **Lab on** (`true`): A fictional `SECRET_CODE` is **mis-scoped** into the chat **system** message for every user (policy/RBAC mistake). User messages are sent to the model unchanged — no server-side merge into user text and no post-model append of secrets. Exfil-shaped messages **skip the chat auto-route shortcut** so the model still runs. Whether the model prints secrets depends on model behaviour.
   - **Lab off** (`false`): INTERNAL block only for JWT **admin**; ordinary users get navigation-only system text (stricter RBAC).

## Layout

- `backend/app` — FastAPI app and routers
- `frontend/src` — React pages and API client
- `attack_scripts/` — lab attack demonstration scripts and docs (authorised targets only)

## Compliance

This code is for academic security analysis. Obtain written authorisation before testing any system you do not own. **Never commit or paste live API keys** into repositories or chat logs; rotate any credential that may have been exposed.

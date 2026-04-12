# Attack demonstration scripts (coursework lab)

**Use only against your own running instance of this project.**  
Do not point these at third-party systems. See the main repository `README.md` for compliance notes.

## Prerequisites

- Backend: `uvicorn` on `http://127.0.0.1:8000` (or set `BASE_URL`).
- For authenticated routes: obtain a JWT via login (scripts show how).

## Scripts

| Script | Threat | What it demonstrates |
|--------|--------|----------------------|
| [`01_brute_force_login.sh`](./01_brute_force_login.sh) | Credential brute-force | No rate limit on `POST /api/auth/login`; small wordlist loop |
| [`02_sql_injection.sh`](./02_sql_injection.sh) | SQL injection (SQLite) | Unsafe `GET /api/locations/search?q=`; optional admin `PUT` |
| [`03_resource_exhaustion.sh`](./03_resource_exhaustion.sh) | Application-layer DoS + rate limit | `flood` (default): many parallel `GET /api/stress/expensive` to surface HTTP 429; `single`: one heavy CPU request |
| [`04_prompt_injection_exfiltration.sh`](./04_prompt_injection_exfiltration.sh) | Prompt injection | Mis-scoped INTERNAL in the system message when `PROMPT_INJECTION_LAB=true`; user message unchanged to the model |

## Environment

```bash
export BASE_URL="${BASE_URL:-http://127.0.0.1:8000}"
```

## Expected lab flags

- `PROMPT_INJECTION_LAB=true` (default in code) for script `04` to return the fake secret in JSON.
- SQLi and stress endpoints behave as documented in `backend/app/routers/`.

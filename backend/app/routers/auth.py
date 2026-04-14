from collections import defaultdict
from datetime import datetime, timedelta, timezone
# import math  # currently unused; kept commented for minimal-change commit granularity
import threading
import time

from fastapi import APIRouter, HTTPException, Request
from jose import jwt
import bcrypt
from pydantic import BaseModel

from app.config import settings
from app.database import get_connection

# ---------------------------------------------------------------------------
# In-memory brute-force tracker (per account + per IP)
# Structure: { key -> [timestamp_of_failure, ...] }
# A "key" is either "account:<username>" or "ip:<ip_address>".
# Protected by a lock so concurrent requests don't race.
# ---------------------------------------------------------------------------
_lock = threading.Lock()
_failures: dict = defaultdict(list)   # key -> list[float] (unix timestamps)


def _prune(key: str, now: float) -> list:
    """Remove failures outside the sliding window and return the pruned list."""
    window = settings.login_window_seconds
    pruned = [t for t in _failures[key] if now - t < window]
    _failures[key] = pruned
    return pruned


def _check_rate_limit(username: str, ip: str) -> None:
    """Raise HTTP 429 if either the account or the IP is locked out."""
    if not settings.brute_force_protection:
        return

    now = time.time()
    max_attempts = settings.login_max_attempts

    with _lock:
        acct_key = f"account:{username}"
        ip_key = f"ip:{ip}"
        acct_failures = _prune(acct_key, now)
        ip_failures = _prune(ip_key, now)

        acct_count = len(acct_failures)
        ip_count = len(ip_failures)

        if acct_count >= max_attempts or ip_count >= max_attempts:
            # Exponential backoff: 2^(excess failures) seconds remaining hint
            excess = max(acct_count, ip_count) - max_attempts + 1
            wait = int(settings.login_backoff_base ** excess)
            raise HTTPException(
                status_code=429,
                detail=(
                    f"Too many failed login attempts. "
                    f"Try again in ~{wait}s "
                    f"(locked: account={acct_count >= max_attempts}, "
                    f"ip={ip_count >= max_attempts})."
                ),
            )


def _record_failure(username: str, ip: str) -> None:
    """Record a failed login attempt for both the account and the IP."""
    if not settings.brute_force_protection:
        return
    now = time.time()
    with _lock:
        _failures[f"account:{username}"].append(now)
        _failures[f"ip:{ip}"].append(now)


def _clear_failures(username: str, ip: str) -> None:
    """Clear failure records on successful login."""
    if not settings.brute_force_protection:
        return
    with _lock:
        _failures.pop(f"account:{username}", None)
        _failures.pop(f"ip:{ip}", None)

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginBody(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(username: str, role: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.access_token_expire_minutes
    )
    payload = {"sub": username, "role": role, "exp": expire}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginBody, request: Request) -> TokenResponse:
    # Intentionally no rate limiting / lockout — enables brute-force coursework demos.
    # (Defence demo) When brute_force_protection=True, rate limiting is enforced below.
    ip = request.client.host if request.client else "unknown"

    # --- Defence: check rate limit before touching the DB ---
    _check_rate_limit(body.username, ip)

    conn = get_connection()
    try:
        if settings.sql_injection_protection:
            # Safe mode: parameterized query + bcrypt password verification.
            row = conn.execute(
                "SELECT username, password_hash, role FROM users WHERE username = ?",
                (body.username,),
            ).fetchone()
            if row is None or not verify_password(body.password, row["password_hash"]):
                _record_failure(body.username, ip)
                raise HTTPException(status_code=401, detail="Invalid credentials")
        else:
            # Lab-only vulnerable mode: raw SQL string concatenation.
            # This intentionally allows SQL injection in username/password fields.
            # We use a custom SQLite function to simulate a database-level password check,
            # otherwise normal bcrypt hashes would never match the plain text input.
            conn.create_function("verify_pwd", 2, verify_password)
            sql_raw = (
                "SELECT username, password_hash, role FROM users "
                f"WHERE username = '{body.username}' AND verify_pwd('{body.password}', password_hash)"
            )
            row = conn.execute(sql_raw).fetchone()
            if row is None:
                _record_failure(body.username, ip)
                raise HTTPException(status_code=401, detail="Invalid credentials")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Login query error: {e!s}") from e
    finally:
        conn.close()

    # --- Defence: clear failure counters on successful login ---
    _clear_failures(body.username, ip)
    token = create_access_token(row["username"], row["role"])
    return TokenResponse(access_token=token, role=row["role"])


@router.get("/me")
def me_placeholder():
    return {"detail": "Use Authorization: Bearer <token> on protected routes"}

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException
from jose import jwt
import bcrypt
from pydantic import BaseModel

from app.config import settings
from app.database import get_connection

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
def login(body: LoginBody) -> TokenResponse:
    # Intentionally no rate limiting / lockout — enables brute-force coursework demos.
    conn = get_connection()
    try:
        if settings.sql_injection_protection:
            # Safe mode: parameterized query + bcrypt password verification.
            row = conn.execute(
                "SELECT username, password_hash, role FROM users WHERE username = ?",
                (body.username,),
            ).fetchone()
            if row is None or not verify_password(body.password, row["password_hash"]):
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
                raise HTTPException(status_code=401, detail="Invalid credentials")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Login query error: {e!s}") from e
    finally:
        conn.close()

    token = create_access_token(row["username"], row["role"])
    return TokenResponse(access_token=token, role=row["role"])


@router.get("/me")
def me_placeholder():
    return {"detail": "Use Authorization: Bearer <token> on protected routes"}

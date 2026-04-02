"""
Location endpoints.

EDUCATIONAL / DEMONSTRATION ONLY: string concatenation SQL is intentionally vulnerable
to SQL injection (e.g. UNION-based data exfiltration, conditional UPDATE tricks).
Do not deploy this pattern to production.
"""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.database import get_connection
from app.deps import TokenPayload, get_current_user, require_admin

router = APIRouter(prefix="/api/locations", tags=["locations"])


class LocationOut(BaseModel):
    id: int
    name: str
    latitude: float
    longitude: float
    is_sensitive: int = 0


def _row_to_loc(row) -> LocationOut:
    return LocationOut(
        id=row["id"],
        name=row["name"],
        latitude=row["latitude"],
        longitude=row["longitude"],
        is_sensitive=row["is_sensitive"] if "is_sensitive" in row.keys() else 0,
    )


@router.get("/safe", response_model=List[LocationOut])
def list_locations_safe(user: TokenPayload = Depends(get_current_user)):
    """Parameterized query — not vulnerable to injection."""
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT id, name, latitude, longitude, is_sensitive FROM locations ORDER BY id"
        ).fetchall()
        return [_row_to_loc(r) for r in rows]
    finally:
        conn.close()


@router.get("/search", response_model=List[LocationOut])
def search_locations_vulnerable(
    q: str = Query(..., min_length=1, description="Name filter — vulnerable to SQLi"),
    user: TokenPayload = Depends(get_current_user),
):
    """
    VULNERABLE: builds SQL with string concatenation.
    Example coursework payloads (lab only): UNION SELECT to read other tables,
    or tricks to alter returned coordinates.
    """
    conn = get_connection()
    try:
        sql_raw = (
            "SELECT id, name, latitude, longitude, is_sensitive FROM locations WHERE name = '" + q + "'"
        )
        rows = conn.execute(sql_raw).fetchall()
        return [_row_to_loc(r) for r in rows]
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Query error: {e!s}") from e
    finally:
        conn.close()


@router.post("/import-batch")
def import_batch_vulnerable(
    sql_script: str,
    _: TokenPayload = Depends(require_admin),
):
    """
    VULNERABLE (admin): executes multiple statements — stacked SQLi / destructive updates.
    For coursework only.
    """
    conn = get_connection()
    try:
        conn.executescript(sql_script)
        conn.commit()
        return {"ok": True, "detail": "Script executed"}
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=str(e)) from e
    finally:
        conn.close()


class UpdateByNameBody(BaseModel):
    name: str
    latitude: float
    longitude: float


@router.put("/coords")
def update_coords_vulnerable(
    body: UpdateByNameBody,
    _: TokenPayload = Depends(require_admin),
):
    """
    VULNERABLE: interpolates values into SQL — injection can broaden WHERE or append statements
    if combined with loose client input (coursework scenario).
    """
    conn = get_connection()
    try:
        sql = (
            f"UPDATE locations SET latitude = {body.latitude}, longitude = {body.longitude} "
            f"WHERE name = '{body.name}'"
        )
        cur = conn.execute(sql)
        conn.commit()
        return {"updated": cur.rowcount, "sql": sql}
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=str(e)) from e
    finally:
        conn.close()

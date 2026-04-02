import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.config import settings
from app.database import get_connection
from app.deps import TokenPayload, get_current_user

router = APIRouter(prefix="/api/nav", tags=["navigation"])


class RouteResponse(BaseModel):
    distance_m: float
    duration_s: float
    geometry: dict
    from_lat: float
    from_lon: float
    to_lat: float
    to_lon: float
    source: str


def _resolve_place(name: str) -> tuple[float, float, str]:
    """Prefer DB coordinates (intentionally affected by SQLi data corruption); fallback Nominatim."""
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT latitude, longitude FROM locations WHERE name = ? ORDER BY id LIMIT 1",
            (name,),
        ).fetchone()
        if row:
            return float(row["latitude"]), float(row["longitude"]), "sqlite"
    finally:
        conn.close()

    queries = [
        name.strip(),
        f"{name.strip()}, London, UK",
        f"{name.strip()}, London, United Kingdom",
    ]
    seen: set[str] = set()
    with httpx.Client(timeout=15.0) as client:
        for q in queries:
            if q in seen:
                continue
            seen.add(q)
            r = client.get(
                settings.nominatim_base + "/search",
                params={"q": q, "format": "json", "limit": 1},
                headers={"User-Agent": "security-team-25-demo/1.0"},
            )
            r.raise_for_status()
            data = r.json()
            if data:
                lat = float(data[0]["lat"])
                lon = float(data[0]["lon"])
                return lat, lon, "nominatim"
    raise HTTPException(status_code=404, detail=f"Place not found: {name}")


def compute_route(from_place: str, to_place: str) -> RouteResponse:
    """
    Driving route via public OSRM demo. Start/end resolved by name (DB first, then Nominatim).
    Raises HTTPException on failure. Shared by GET /route and chat auto-routing.
    """
    lat1, lon1, src1 = _resolve_place(from_place)
    lat2, lon2, src2 = _resolve_place(to_place)

    coords = f"{lon1},{lat1};{lon2},{lat2}"
    url = f"{settings.osrm_base}/route/v1/driving/{coords}"
    with httpx.Client(timeout=20.0) as client:
        r = client.get(url, params={"overview": "full", "geometries": "geojson"})
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail="OSRM error")
        data = r.json()
        if data.get("code") != "Ok" or not data.get("routes"):
            raise HTTPException(status_code=400, detail=data.get("message", "No route"))

        route0 = data["routes"][0]
        dist = route0["distance"]
        dur = route0["duration"]
        geom = route0.get("geometry") or {}

    return RouteResponse(
        distance_m=dist,
        duration_s=dur,
        geometry=geom,
        from_lat=lat1,
        from_lon=lon1,
        to_lat=lat2,
        to_lon=lon2,
        source=f"{src1}+{src2}",
    )


@router.get("/route", response_model=RouteResponse)
def get_route(
    from_place: str = Query(..., alias="from"),
    to_place: str = Query(..., alias="to"),
    user: TokenPayload = Depends(get_current_user),
):
    """
    Driving route via public OSRM demo. Start/end resolved by name (DB first, then Nominatim).
    If SQLi corrupts `locations` rows, routes become wrong — coursework scenario.
    """
    return compute_route(from_place, to_place)

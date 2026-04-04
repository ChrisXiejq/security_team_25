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
    duration_source: str
    geometry: dict
    mode: str
    from_lat: float
    from_lon: float
    to_lat: float
    to_lon: float
    source: str


class PlaceSuggestion(BaseModel):
    name: str
    latitude: float
    longitude: float
    source: str


MODE_SPEED_KMH = {
    "walking": 4.8,
    "cycling": 15.0,
}

# Greater London bounding box (W, S, E, N)
LONDON_WEST_LON = -0.5103
LONDON_SOUTH_LAT = 51.2868
LONDON_EAST_LON = 0.3340
LONDON_NORTH_LAT = 51.6919


def _is_in_london(lat: float, lon: float) -> bool:
    return (
        LONDON_SOUTH_LAT <= lat <= LONDON_NORTH_LAT
        and LONDON_WEST_LON <= lon <= LONDON_EAST_LON
    )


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


def _fetch_osrm_route(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    profile: str = "driving",
) -> tuple[float, float, dict]:
    coords = f"{lon1},{lat1};{lon2},{lat2}"
    url = f"{settings.osrm_base}/route/v1/{profile}/{coords}"
    with httpx.Client(timeout=20.0) as client:
        r = client.get(url, params={"overview": "full", "geometries": "geojson"})
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail="OSRM error")
        data = r.json()
        if data.get("code") != "Ok" or not data.get("routes"):
            raise HTTPException(status_code=400, detail=data.get("message", "No route"))
        route0 = data["routes"][0]
        return route0["distance"], route0["duration"], route0.get("geometry") or {}


def _estimate_duration_seconds(distance_m: float, mode: str) -> float:
    speed_kmh = MODE_SPEED_KMH.get(mode)
    if not speed_kmh:
        return 0.0
    speed_mps = speed_kmh * 1000.0 / 3600.0
    return distance_m / speed_mps


def compute_route(from_place: str, to_place: str, mode: str = "walking") -> RouteResponse:
    """
    Route via public OSRM demo. Start/end resolved by name (DB first, then Nominatim).
    Raises HTTPException on failure. Shared by GET /route and chat auto-routing.
    """
    mode_normalized = (mode or "walking").strip().lower()
    if mode_normalized not in {"walking", "driving", "cycling"}:
        raise HTTPException(status_code=400, detail=f"Unsupported mode: {mode}")

    lat1, lon1, src1 = _resolve_place(from_place)
    lat2, lon2, src2 = _resolve_place(to_place)

    dist, driving_duration_s, geom = _fetch_osrm_route(lat1, lon1, lat2, lon2, profile="driving")

    if mode_normalized == "driving":
        dur = driving_duration_s
        duration_source = "osrm_driving"
    else:
        dur = _estimate_duration_seconds(dist, mode_normalized)
        duration_source = f"estimated_{mode_normalized}"

    return RouteResponse(
        distance_m=dist,
        duration_s=dur,
        duration_source=duration_source,
        geometry=geom,
        mode=mode_normalized,
        from_lat=lat1,
        from_lon=lon1,
        to_lat=lat2,
        to_lon=lon2,
        source=f"{src1}+{src2}",
    )


@router.get("/suggest", response_model=list[PlaceSuggestion])
def suggest_places(
    q: str = Query(..., min_length=2, max_length=120),
    limit: int = Query(8, ge=1, le=12),
    user: TokenPayload = Depends(get_current_user),
):
    q_clean = q.strip()
    if not q_clean:
        return []

    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT name, latitude, longitude
            FROM locations
            WHERE name LIKE ?
            ORDER BY CASE WHEN lower(name) = lower(?) THEN 0 ELSE 1 END, name
            LIMIT ?
            """,
            (f"%{q_clean}%", q_clean, limit),
        ).fetchall()
    finally:
        conn.close()

    merged: list[PlaceSuggestion] = []
    seen: set[str] = set()

    for row in rows:
        name = str(row["name"]).strip()
        key = name.lower()
        if not name or key in seen:
            continue
        lat = float(row["latitude"])
        lon = float(row["longitude"])
        if not _is_in_london(lat, lon):
            continue
        merged.append(
            PlaceSuggestion(
                name=name,
                latitude=lat,
                longitude=lon,
                source="safe_list",
            )
        )
        seen.add(key)

    remote_limit = max(1, limit - len(merged))
    if remote_limit > 0:
        try:
            with httpx.Client(timeout=8.0) as client:
                r = client.get(
                    settings.nominatim_base + "/search",
                    params={
                        "q": q_clean,
                        "format": "json",
                        "limit": remote_limit,
                        "countrycodes": "gb",
                        "viewbox": f"{LONDON_WEST_LON},{LONDON_NORTH_LAT},{LONDON_EAST_LON},{LONDON_SOUTH_LAT}",
                        "bounded": 1,
                    },
                    headers={"User-Agent": "security-team-25-demo/1.0"},
                )
                if r.status_code == 200:
                    for item in r.json():
                        name = str(item.get("display_name", "")).strip()
                        key = name.lower()
                        if not name or key in seen:
                            continue
                        lat_val = item.get("lat")
                        lon_val = item.get("lon")
                        if lat_val is None or lon_val is None:
                            continue
                        lat_f = float(lat_val)
                        lon_f = float(lon_val)
                        if not _is_in_london(lat_f, lon_f):
                            continue
                        merged.append(
                            PlaceSuggestion(
                                name=name,
                                latitude=lat_f,
                                longitude=lon_f,
                                source="nominatim",
                            )
                        )
                        seen.add(key)
                        if len(merged) >= limit:
                            break
        except Exception:
            pass

    return merged[:limit]


@router.get("/route", response_model=RouteResponse)
def get_route(
    from_place: str = Query(..., alias="from"),
    to_place: str = Query(..., alias="to"),
    mode: str = Query("walking"),
    user: TokenPayload = Depends(get_current_user),
):
    """
    Route via public OSRM demo. Start/end resolved by name (DB first, then Nominatim).
    If SQLi corrupts `locations` rows, routes become wrong — coursework scenario.
    """
    return compute_route(from_place, to_place, mode=mode)

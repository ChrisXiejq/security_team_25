from fastapi import APIRouter, Depends

from app import metrics_store
from app.config import settings
from app.deps import TokenPayload, require_admin

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/traffic")
def traffic_dashboard(_: TokenPayload = Depends(require_admin)):
    """In-process metrics + defense settings (admin only)."""
    data = metrics_store.snapshot()
    data["defense"] = {
        "enabled": settings.defense_enabled,
        "per_ip_per_minute_default": settings.rate_limit_per_ip_per_minute,
        "per_ip_per_minute_stress": settings.rate_limit_stress_per_ip_per_minute,
    }
    return data

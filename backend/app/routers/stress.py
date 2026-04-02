"""
High-cost endpoint for coursework DDoS / load-testing demos (lab environment only).
"""

import math
import time

from fastapi import APIRouter, Depends, Query

from app.deps import TokenPayload, get_current_user

router = APIRouter(prefix="/api/stress", tags=["stress"])


@router.get("/expensive")
def expensive_computation(
    iterations: int = Query(500_000, ge=10_000, le=5_000_000),
    user: TokenPayload = Depends(get_current_user),
):
    """
    CPU-bound work per request — no rate limit. Use only in controlled lab demos.
    """
    t0 = time.perf_counter()
    s = 0.0
    for i in range(iterations):
        s += math.sqrt(float(i % 10000)) * math.sin(i * 0.01)
    elapsed = time.perf_counter() - t0
    return {"iterations": iterations, "checksum": s, "seconds": round(elapsed, 4)}


@router.get("/ping")
def ping():
    return {"ok": True}

"""Request logging + optional per-IP sliding-window rate limit (application-layer DoS mitigation)."""

import threading
import time
from collections import deque
from typing import Callable, Deque, Dict, Tuple

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.config import settings
from app import metrics_store

# (client_ip, bucket_key) -> deque of request timestamps (monotonic)
_buckets: Dict[Tuple[str, str], Deque[float]] = {}
_bucket_lock = threading.Lock()


def _client_ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip() or "unknown"
    if request.client:
        return request.client.host
    return "unknown"


def _allow(ip: str, bucket: str, limit: int, window_sec: float) -> bool:
    if limit <= 0:
        return True
    now = time.monotonic()
    key = (ip, bucket)
    with _bucket_lock:
        dq = _buckets.get(key)
        if dq is None:
            dq = deque()
            _buckets[key] = dq
        while dq and now - dq[0] > window_sec:
            dq.popleft()
        if len(dq) >= limit:
            return False
        dq.append(now)
        return True


def _exempt_path(path: str) -> bool:
    if path in ("/api/health", "/docs", "/openapi.json", "/redoc"):
        return True
    if path.startswith("/docs") or path.startswith("/static"):
        return True
    return False


def _limit_for_path(path: str) -> Tuple[int, str]:
    """Returns (max_requests_per_window, bucket_name)."""
    if path.startswith("/api/stress"):
        return settings.rate_limit_stress_per_ip_per_minute, "stress"
    return settings.rate_limit_per_ip_per_minute, "default"


class TrafficDefenseMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        path = request.url.path
        method = request.method
        ip = _client_ip(request)

        if request.method == "OPTIONS":
            return await call_next(request)

        if settings.defense_enabled and not _exempt_path(path):
            limit, bucket = _limit_for_path(path)
            if not _allow(ip, bucket, limit, 60.0):
                metrics_store.record_rate_limited()
                metrics_store.record_request(
                    path=path,
                    method=method,
                    status_code=429,
                    client_ip=ip,
                    response_bytes=80,
                )
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Rate limit exceeded (application-layer defense). Slow down or try again later.",
                    },
                )

        response = await call_next(request)
        # Approximate body size for dashboard (headers not counted)
        try:
            cl = response.headers.get("content-length")
            nbytes = int(cl) if cl and cl.isdigit() else 0
        except (TypeError, ValueError):
            nbytes = 0
        metrics_store.record_request(
            path=path,
            method=method,
            status_code=response.status_code,
            client_ip=ip,
            response_bytes=nbytes,
        )
        return response

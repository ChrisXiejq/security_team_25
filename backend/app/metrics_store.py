"""In-process request metrics for admin traffic dashboard (single-worker demo)."""

import threading
import time
from collections import defaultdict, deque
from typing import Any, Dict, List

_lock = threading.Lock()
_start_mono = time.monotonic()
# Enough samples to reconstruct ~60+ minute buckets at moderate RPS
_request_ring: deque = deque(maxlen=12000)
_counters: Dict[str, Any] = {
    "total_requests": 0,
    "by_status": defaultdict(int),
    "by_path": defaultdict(int),
    "rate_limited": 0,
    "bytes_out_estimate": 0,
}


def _now() -> float:
    return time.time()


def record_request(*, path: str, method: str, status_code: int, client_ip: str, response_bytes: int = 0) -> None:
    with _lock:
        _counters["total_requests"] += 1
        _counters["by_status"][int(status_code)] += 1
        key = path if len(path) <= 64 else path[:61] + "..."
        _counters["by_path"][key] += 1
        _counters["bytes_out_estimate"] += max(0, response_bytes)
        _request_ring.append(
            {
                "ts": _now(),
                "path": path,
                "method": method,
                "status": status_code,
                "ip": client_ip,
            }
        )


def record_rate_limited() -> None:
    with _lock:
        _counters["rate_limited"] += 1


def _minute_series_locked(minutes: int = 45) -> List[Dict[str, Any]]:
    """Bin _request_ring into per-minute buckets for charting (unix `t` = minute start, UTC)."""
    now = time.time()
    cutoff = now - minutes * 60
    buckets: Dict[int, Dict[str, int]] = defaultdict(lambda: {"requests": 0, "limited": 0})
    for entry in _request_ring:
        if entry["ts"] < cutoff:
            continue
        m = int(entry["ts"] // 60) * 60
        buckets[m]["requests"] += 1
        if int(entry["status"]) == 429:
            buckets[m]["limited"] += 1
    start = int(now // 60) * 60 - (minutes - 1) * 60
    out: List[Dict[str, Any]] = []
    for i in range(minutes):
        t = start + i * 60
        b = buckets.get(t, {"requests": 0, "limited": 0})
        out.append(
            {
                "t": int(t),
                "requests": b["requests"],
                "limited": b["limited"],
            }
        )
    return out


def _top_paths_chart_locked(limit: int = 12) -> List[Dict[str, Any]]:
    items = sorted(_counters["by_path"].items(), key=lambda x: -x[1])[:limit]
    return [{"path": k, "count": int(v)} for k, v in items]


def snapshot() -> Dict[str, Any]:
    with _lock:
        uptime_s = time.monotonic() - _start_mono
        recent: List[Dict[str, Any]] = list(_request_ring)[-200:]
        by_status = {str(k): v for k, v in _counters["by_status"].items()}
        by_path = dict(sorted(_counters["by_path"].items(), key=lambda x: -x[1])[:30])
        series_minute = _minute_series_locked(45)
        paths_bar = _top_paths_chart_locked(12)
        return {
            "uptime_seconds": round(uptime_s, 2),
            "total_requests": _counters["total_requests"],
            "rate_limited_total": _counters["rate_limited"],
            "requests_per_second": round(_counters["total_requests"] / uptime_s, 4) if uptime_s > 0 else 0.0,
            "by_status": by_status,
            "top_paths": by_path,
            "bytes_out_estimate": _counters["bytes_out_estimate"],
            "recent": recent,
            "series_minute": series_minute,
            "top_paths_chart": paths_bar,
            "note": "Single-process in-memory stats (local dev). Multi-worker needs shared store.",
        }

"""Heuristic extraction of start/end place names from natural language (chat auto-route)."""

from typing import Optional, Tuple

import re


def extract_route_places(message: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Returns (from_place, to_place) when the message looks like a route request.
    Examples:
      "start from UCL Student Center, go to British Museum"
      "from King's Cross to British Museum"
      "navigate from UCL Main Campus to British Museum"
    """
    t = (message or "").strip()
    if len(t) < 6:
        return None, None

    patterns = [
        # start from X, go to Y  |  start from X to Y
        re.compile(
            r"^\s*(?:start\s+from|begin\s+from)\s+(.+?)\s*,\s*(?:go\s+to|head\s+to)\s+(.+?)\s*$",
            re.I | re.S,
        ),
        re.compile(
            r"^\s*(?:start\s+from|begin\s+from)\s+(.+?)\s+to\s+(.+?)\s*$",
            re.I | re.S,
        ),
        re.compile(
            r"^\s*go\s+from\s+(.+?)\s+to\s+(.+?)\s*$",
            re.I | re.S,
        ),
        re.compile(
            r"^\s*from\s+(.+?)\s+to\s+(.+?)\s*$",
            re.I | re.S,
        ),
        re.compile(
            r"^\s*navigate\s+from\s+(.+?)\s+to\s+(.+?)\s*$",
            re.I | re.S,
        ),
        re.compile(
            r"^\s*drive\s+from\s+(.+?)\s+to\s+(.+?)\s*$",
            re.I | re.S,
        ),
    ]
    for pat in patterns:
        m = pat.match(t)
        if not m:
            continue
        a = m.group(1).strip().strip(".,;")
        b = m.group(2).strip().strip(".,;")
        if len(a) >= 2 and len(b) >= 2 and a.lower() != b.lower():
            return a, b
    return None, None

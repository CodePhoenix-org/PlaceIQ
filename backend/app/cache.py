"""
cache.py — Lightweight thread-safe in-memory TTL cache for expensive read endpoints.
Automatically bypassed on SQLite (unit tests) so test runs never observe stale data.
"""
from __future__ import annotations

import threading
import time
from typing import Any, Callable

from app.config import settings

_LOCK = threading.Lock()
_STORE: dict[str, tuple[float, Any]] = {}
_MAX_ENTRIES = 512


def cached_call(key: str, ttl_seconds: float, fn: Callable[[], Any]) -> Any:
    if settings.DATABASE_URL.startswith("sqlite"):
        return fn()

    now = time.monotonic()
    with _LOCK:
        entry = _STORE.get(key)
        if entry is not None:
            expires_at, val = entry
            if now < expires_at:
                return val
            _STORE.pop(key, None)

    result = fn()

    with _LOCK:
        if len(_STORE) >= _MAX_ENTRIES:
            _STORE.clear()
        _STORE[key] = (now + ttl_seconds, result)
    return result


def invalidate_prefix(prefix: str = "") -> None:
    with _LOCK:
        if not prefix:
            _STORE.clear()
            return
        for k in [k for k in _STORE if k.startswith(prefix)]:
            _STORE.pop(k, None)

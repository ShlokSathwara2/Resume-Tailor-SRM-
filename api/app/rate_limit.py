from __future__ import annotations

import time
from collections import deque
from dataclasses import dataclass, field
from threading import Lock
from typing import Deque

# Requests are counted per process. Serverless deployments may run more than
# one instance, so this is burst protection, not a billing quota. Login lockout
# in the database remains the authoritative credential throttle.
WINDOW_SECONDS = 60.0
GLOBAL_LIMIT = 240
AUTH_LIMIT = 20
EXPENSIVE_LIMIT = 60

AUTH_PREFIXES = ("/api/auth",)
EXPENSIVE_PREFIXES = (
    "/api/jd",
    "/api/tailor",
    "/api/render",
    "/api/rewrite",
    "/api/uploads",
    "/api/github",
)


@dataclass
class _Bucket:
    hits: Deque[float] = field(default_factory=deque)


class RateLimiter:
    """A small sliding-window limiter with bounded memory."""

    def __init__(
        self, limit: int, window: float = WINDOW_SECONDS, max_keys: int = 20_000
    ) -> None:
        self.limit = limit
        self.window = window
        self.max_keys = max_keys
        self._buckets: dict[str, _Bucket] = {}
        self._lock = Lock()

    def check(self, key: str) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self.window
        with self._lock:
            bucket = self._buckets.get(key)
            if bucket is None:
                bucket = _Bucket()
                self._buckets[key] = bucket
            while bucket.hits and bucket.hits[0] <= cutoff:
                bucket.hits.popleft()
            if len(bucket.hits) >= self.limit:
                retry_after = max(
                    1, int(self.window - (now - bucket.hits[0])) + 1
                )
                return False, retry_after
            bucket.hits.append(now)
            if len(self._buckets) > self.max_keys:
                self._prune(cutoff)
            return True, 0

    def _prune(self, cutoff: float) -> None:
        stale = [
            key
            for key, bucket in self._buckets.items()
            if not bucket.hits or bucket.hits[-1] <= cutoff
        ]
        for key in stale[: self.max_keys // 2]:
            self._buckets.pop(key, None)


global_limiter = RateLimiter(GLOBAL_LIMIT)
auth_limiter = RateLimiter(AUTH_LIMIT)
expensive_limiter = RateLimiter(EXPENSIVE_LIMIT)


def client_key(request) -> str:  # type: ignore[no-untyped-def]
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first = forwarded.split(",", 1)[0].strip()
        if first:
            return first
    return request.client.host if request.client else "unknown"


def limit_for_path(request) -> tuple[RateLimiter, int] | None:  # type: ignore[no-untyped-def]
    path = request.url.path
    if path == "/api/health":
        return None
    if path.startswith(AUTH_PREFIXES):
        return auth_limiter, AUTH_LIMIT
    if path.startswith(EXPENSIVE_PREFIXES):
        return expensive_limiter, EXPENSIVE_LIMIT
    return global_limiter, GLOBAL_LIMIT

"""
Small TTL cache for AI responses.

This intentionally mirrors the interface a Redis-backed cache would expose, so
production can swap the storage implementation without changing AIService.
"""
from datetime import datetime, timedelta
from typing import Any, Dict, Optional, Tuple


class TTLCache:
    def __init__(self, ttl_seconds: int = 900, max_size: int = 512):
        self.ttl = timedelta(seconds=ttl_seconds)
        self.max_size = max_size
        self._store: Dict[str, Tuple[datetime, Any]] = {}

    def get(self, key: str) -> Optional[Any]:
        item = self._store.get(key)
        if not item:
            return None
        expires_at, value = item
        if datetime.utcnow() >= expires_at:
            self._store.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any) -> None:
        if len(self._store) >= self.max_size:
            oldest_key = min(self._store, key=lambda k: self._store[k][0])
            self._store.pop(oldest_key, None)
        self._store[key] = (datetime.utcnow() + self.ttl, value)


ai_response_cache = TTLCache()

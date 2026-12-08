"""
In-process AI assistant metrics.

Use this for fast operational visibility. A future persistent collector can
consume the same record shape and write it to Postgres, Redis, or Prometheus.
"""
from collections import Counter, deque
from dataclasses import dataclass, asdict
from datetime import datetime
from threading import Lock
from typing import Any, Dict, Optional


@dataclass
class AIMetricRecord:
    intent: str
    model: str
    success: bool
    db_ms: float = 0.0
    ai_ms: float = 0.0
    total_ms: float = 0.0
    input_tokens: int = 0
    output_tokens: int = 0
    cost_inr: float = 0.0
    cache_hit: bool = False
    error: Optional[str] = None
    created_at: str = ""

    def to_dict(self) -> Dict[str, Any]:
        data = asdict(self)
        data["created_at"] = self.created_at or datetime.utcnow().isoformat()
        return data


class AIMetricsCollector:
    def __init__(self, max_records: int = 500):
        self._records = deque(maxlen=max_records)
        self._lock = Lock()

    def record(self, metric: AIMetricRecord) -> None:
        metric.created_at = metric.created_at or datetime.utcnow().isoformat()
        with self._lock:
            self._records.append(metric)

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            records = list(self._records)

        total = len(records)
        successes = sum(1 for r in records if r.success)
        errors = total - successes
        cache_hits = sum(1 for r in records if r.cache_hit)
        avg_latency = sum(r.total_ms for r in records) / total if total else 0.0
        avg_ai = sum(r.ai_ms for r in records) / total if total else 0.0
        avg_db = sum(r.db_ms for r in records) / total if total else 0.0
        by_intent = Counter(r.intent for r in records)
        by_model = Counter(r.model for r in records)

        return {
            "requests": total,
            "success_rate": (successes / total * 100) if total else 0.0,
            "errors": errors,
            "cache_hit_rate": (cache_hits / total * 100) if total else 0.0,
            "average_latency_ms": round(avg_latency, 2),
            "average_db_ms": round(avg_db, 2),
            "average_ai_ms": round(avg_ai, 2),
            "tokens": {
                "input": sum(r.input_tokens for r in records),
                "output": sum(r.output_tokens for r in records),
                "total": sum(r.input_tokens + r.output_tokens for r in records),
            },
            "estimated_cost_inr": round(sum(r.cost_inr for r in records), 4),
            "by_intent": dict(by_intent),
            "by_model": dict(by_model),
            "recent": [r.to_dict() for r in records[-20:]],
        }


ai_metrics = AIMetricsCollector()

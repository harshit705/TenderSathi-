"""
Free-text filter extraction for tender search.
"""
import re
from datetime import datetime, timedelta
from typing import Any, Dict

from config.constants import SCRAPER_STATES


_STOPWORDS = {
    "find", "show", "all", "tender", "tenders", "bid", "bids", "above", "over",
    "more", "than", "greater", "in", "for", "me", "please", "compare", "similar",
    "closing", "this", "week", "the", "a", "an", "of", "with", "and", "to", "is",
    "are", "what", "which", "give", "list", "about", "explain", "summarize",
    "department", "organisation", "organization", "city", "portal", "status",
}

_VALUE_RE = re.compile(
    r"(?:above|over|more than|greater than|>\s*)?\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac)\b",
    re.IGNORECASE,
)
_EMD_RE = re.compile(r"\bemd\s*(?:above|over|more than|greater than|>\s*)?\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac)?\b", re.I)
_QUOTED_RE = re.compile(r'(?:"([^"]+)"|\'([^\']+)\')')


class FilterService:
    def extract(self, question: str) -> Dict[str, Any]:
        text = question.lower()
        filters: Dict[str, Any] = {}

        matched_states = [s for s in SCRAPER_STATES if s.lower() in text]
        if len(matched_states) == 1:
            filters["state"] = matched_states[0]
        for state in matched_states:
            text = text.replace(state.lower(), " ")

        for cat in ("goods", "services", "works"):
            if re.search(rf"\b{cat}\b", text):
                filters["category"] = cat.capitalize()
                text = re.sub(rf"\b{cat}\b", " ", text)
                break

        self._extract_named_filter(text, filters, "department", r"\bdepartment\s+(?:of\s+)?([a-z0-9 &.-]{3,50})")
        self._extract_named_filter(text, filters, "organisation", r"\b(?:organisation|organization)\s+(?:of\s+)?([a-z0-9 &.-]{3,50})")
        self._extract_named_filter(text, filters, "city", r"\b(?:city|location)\s+(?:of\s+|in\s+)?([a-z0-9 &.-]{3,40})")
        self._extract_named_filter(text, filters, "portal", r"\bportal\s+([a-z0-9 &.-]{3,40})")
        self._extract_named_filter(text, filters, "tender_status", r"\bstatus\s+([a-z0-9 &.-]{3,30})")
        self._extract_named_filter(text, filters, "procurement_type", r"\b(?:procurement|tender)\s+type\s+([a-z0-9 &.-]{3,40})")

        value_match = _VALUE_RE.search(text)
        if value_match:
            filters["min_value"] = self._to_inr(value_match.group(1), value_match.group(2))
            text = text[: value_match.start()] + " " + text[value_match.end():]

        emd_match = _EMD_RE.search(text)
        if emd_match:
            filters["emd"] = emd_match.group(0)

        if re.search(r"\bclosing (soon|this week)\b|\bdeadline (soon|this week)\b|\bexpiring soon\b", text):
            filters["closing_soon"] = True
        if re.search(r"\bpublished (today|this week|last week)\b", text):
            filters["published_after"] = (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d")

        quoted = [m.group(1) or m.group(2) for m in _QUOTED_RE.finditer(question)]
        if quoted:
            filters["search"] = quoted[0][:120]
        else:
            leftover_words = [
                w for w in re.findall(r"[a-zA-Z0-9]+", text)
                if w not in _STOPWORDS and len(w) > 2
            ]
            if leftover_words:
                filters["search"] = " ".join(leftover_words[:5])

        return filters

    @staticmethod
    def _to_inr(amount: str, unit: str) -> float:
        multiplier = 10_000_000 if unit.lower() in ("crore", "cr") else 100_000
        return float(amount) * multiplier

    @staticmethod
    def _extract_named_filter(text: str, filters: Dict[str, Any], key: str, pattern: str) -> None:
        match = re.search(pattern, text, re.I)
        if match:
            value = re.split(r"\b(closing|above|over|with|and|for|in)\b", match.group(1).strip())[0].strip(" .,-")
            if value:
                filters[key] = value[:80]

"""
Intent classification and Tender ID candidate extraction for TenderSathi AI.
"""
from enum import Enum
import re
from typing import List, Optional

from services.domain_guard_service import domain_guard
from schemas.ai_schema import ScopeClassification


class AIIntent(str, Enum):
    SEARCH = "search"
    QUESTION = "question"
    OFF_TOPIC = "off_topic"
    GREETING = "greeting"
    FOLLOW_UP = "follow_up"
    COMPARISON = "comparison"
    ANALYSIS = "analysis"
    SUMMARY = "summary"


class IntentService:
    _GREETING_RE = re.compile(r"^\s*(hi|hello|hey|namaste|good\s+(morning|afternoon|evening))[\s!.]*$", re.I)
    _COMPARE_RE = re.compile(r"\b(compare|comparison|versus|vs\.?|difference|better tender)\b", re.I)
    _SUMMARY_RE = re.compile(r"\b(summarize|summary|brief|shortlist|explain this tender)\b", re.I)
    _ANALYSIS_RE = re.compile(r"\b(analy[sz]e|insight|trend|risk|eligibility|should i bid|recommend)\b", re.I)
    _FOLLOW_UP_RE = re.compile(r"\b(these|those|same|above|it|that tender|previous|earlier)\b", re.I)
    _QUESTION_RE = re.compile(r"\b(what|which|how|when|where|why|emd|eligibility|deadline|closing|fee)\b|\?$", re.I)
    _SEARCH_RE = re.compile(r"\b(find|show|list|search|tenders?|bids?|procurement|rfp|rfq)\b", re.I)
    _TENDER_ID_RE = re.compile(r"\b([A-Za-z]{2,4}[_-][A-Za-z0-9_-]{3,25}|TND-[A-Za-z0-9-]+)\b", re.I)

    def classify(self, message: str, has_history: bool = False) -> AIIntent:
        text = message.strip()
        scope, _ = domain_guard.classify_scope(text)
        if scope == ScopeClassification.OUT_OF_SCOPE:
            return AIIntent.OFF_TOPIC

        if self._GREETING_RE.search(text):
            return AIIntent.GREETING
        if self._COMPARE_RE.search(text):
            return AIIntent.COMPARISON
        if self._SUMMARY_RE.search(text):
            return AIIntent.SUMMARY
        if self._ANALYSIS_RE.search(text):
            return AIIntent.ANALYSIS
        if has_history and self._FOLLOW_UP_RE.search(text):
            return AIIntent.FOLLOW_UP
        if self._SEARCH_RE.search(text):
            return AIIntent.SEARCH
        if self._QUESTION_RE.search(text):
            return AIIntent.QUESTION
        return AIIntent.QUESTION

    def extract_tender_id_candidates(self, message: str) -> List[str]:
        matches = self._TENDER_ID_RE.findall(message)
        candidates = []
        for m in matches:
            clean = m.strip().upper()
            if clean and clean not in candidates:
                candidates.append(clean)
        return candidates


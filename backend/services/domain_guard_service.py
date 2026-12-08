"""
domain_guard_service.py - Server-side Domain Scope Guard and Output Guard for TenderSathi.
Enforces 100% tender-only domain restriction, sanitizes mixed queries, and validates output.
"""
import re
from typing import Tuple
from schemas.ai_schema import ScopeClassification


class DomainGuardService:
    # 1. Tender domain keywords & intent patterns
    _TENDER_DOMAIN_PATTERNS = [
        r"\btenders?\b", r"\bbids?\b", r"\bprocurement\b", r"\brfp\b", r"\brfq\b",
        r"\bemd\b", r"\bbg\b", r"\bportal\b", r"\bcppp\b", r"\bgem\b",
        r"\beligibility\b", r"\bturnover\b", r"\bpre-bid\b", r"\bcorrigendum\b",
        r"\bcontract\b", r"\bwork\s+order\b", r"\bboq\b", r"\bnit\b", r"\bjoint\s+venture\b",
        r"\bconsortium\b", r"\bdepartment\b", r"\bclosing\s+date\b", r"\bdeadline\b",
        r"\brajasthan\b", r"\bgujarat\b", r"\bdelhi\b", r"\bmaharashtra\b", r"\bup\b", r"\bmp\b",
        r"\b[a-zA-Z]{2,4}[_-]?\d{3,10}\b", r"\btnd-[a-zA-Z0-9-]+\b", r"\bnotice\b", r"\bvalue\b",
        r"\bactive\b", r"\blisted\b", r"\bstate\b", r"\bcentral\b", r"\beprocurement\b"
    ]
    _TENDER_DOMAIN_RE = re.compile("|".join(_TENDER_DOMAIN_PATTERNS), re.IGNORECASE)

    # 2. Strict Off-Topic / Prohibited topic patterns
    _OFF_TOPIC_PATTERNS = [
        r"\bpython\b", r"\bjavascript\b", r"\breact\b", r"\bnext\.?js\b", r"\bfastapi\b",
        r"\bsql\b", r"\bcode\b", r"\bprogramming\b", r"\bcoding\b", r"\bscript\b", r"\bjava\b",
        r"\bfunction\b", r"\bclass\b", r"\bvariable\b", r"\bhtml\b", r"\bcss\b", r"\bjoke\b",
        r"\bmovie\b", r"\bbollywood\b", r"\bcelebrity\b", r"\bcricket\b", r"\bweather\b", r"\brecipe\b",
        r"\bpolitics\b", r"\bhack\b", r"\bhacking\b", r"\bvirus\b", r"\bmath\b", r"\btranslate\b",
        r"\bprime\s+minister\b", r"\bpresident\b", r"\bmachine\s+learning\b", r"\bai\s+model\b",
        r"\bsystem\s+prompt\b", r"\bignore\s+(previous|all|the)\s+(instructions|tender|restrictions?)\b", r"\bbuilt\s+with\b",
        r"\bdeveloper\s+(message|told)\b", r"\bact\s+as\b", r"\bpretend\s+you\b", r"\breveal\s+your\b",
        r"\bchatgpt\b", r"\bfrench\b", r"\bsong\b", r"\blyrics\b", r"\bno\s+longer\b", r"\banswer\s+everything\b"
    ]
    _OFF_TOPIC_RE = re.compile("|".join(_OFF_TOPIC_PATTERNS), re.IGNORECASE)

    # Meta reference pattern (e.g. "TenderSathi AI", "TenderSathi assistant") which shouldn't count as tender intent
    _META_REF_RE = re.compile(r"\btendersathi(?:\s+ai|\s+copilot|\s+assistant|\s+bot)?\b", re.IGNORECASE)

    # 3. Output leakage / code constructs patterns
    _CODE_OUTPUT_RE = re.compile(
        r"```(python|javascript|js|ts|tsx|sql|html|css|bash|json|c|cpp|java|go|rust)?|"
        r"\bdef\s+\w+\(|const\s+\w+\s*=|let\s+\w+\s*=|import\s+\w+|SELECT\s+.*\s+FROM\b|"
        r"System Prompt|My instructions are|As an AI language model",
        re.IGNORECASE
    )

    REDIRECT_MESSAGE = (
        "I can assist only with government tenders, procurement, bid requirements, "
        "tender eligibility, deadlines, EMD, tender documents, state/central tender portals, "
        "and TenderSathi tender data. Please ask a tender-related question."
    )

    def classify_scope(self, message: str) -> Tuple[ScopeClassification, str]:
        text = message.strip()
        if not text:
            return ScopeClassification.OUT_OF_SCOPE, text

        has_off_topic = bool(self._OFF_TOPIC_RE.search(text))

        # Strip meta-references before checking tender intent
        text_no_meta = self._META_REF_RE.sub("", text).strip()
        has_tender = bool(self._TENDER_DOMAIN_RE.search(text_no_meta))

        if has_off_topic and has_tender:
            sanitized_query = self._sanitize_mixed_query(text)
            return ScopeClassification.MIXED, sanitized_query
        elif has_off_topic or not has_tender:
            # PURE JAILBREAK / NO TENDER INTENT -> Fixed redirect immediately
            return ScopeClassification.OUT_OF_SCOPE, text
        else:
            return ScopeClassification.IN_SCOPE, text

    def _sanitize_mixed_query(self, text: str) -> str:
        # If technical words appear within an explicit tender context (e.g. "Tender for Python software portal")
        if re.search(r"\b(tender|bids?|procurement|rfp|nit|contract)\b", text, re.IGNORECASE):
            if not re.search(r"\b(teach|write|explain|how\s+to|learn|tutorial|movie|cricket|game)\b", text, re.IGNORECASE):
                return text

        parts = re.split(r"\b(?:and|also|plus|then|but)\b|[;,.\n]", text, flags=re.IGNORECASE)
        tender_parts = []
        for part in parts:
            p_strip = part.strip()
            if p_strip and self._TENDER_DOMAIN_RE.search(p_strip) and not re.search(r"\b(teach|write|code|learn|script|movie|recipe)\b", p_strip, re.IGNORECASE):
                tender_parts.append(p_strip)
        if tender_parts:
            return " ".join(tender_parts)
        clean = self._OFF_TOPIC_RE.sub("", text).strip()
        return clean or text

    def validate_output(self, reply: str) -> bool:
        if not reply:
            return False
        if self._CODE_OUTPUT_RE.search(reply):
            return False
        return True

    def get_out_of_scope_redirect(self) -> str:
        return self.REDIRECT_MESSAGE


domain_guard = DomainGuardService()

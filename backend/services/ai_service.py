"""
Application service for TenderSathi AI chat.
"""
import hashlib
import json
import logging
import uuid
import time
from typing import Any, Dict, List, Optional

from clients.tarqa_client import TarqaAIClient, TarqaAIError, tarqa_client
from repositories.tender_repository import TenderRepository
from schemas.ai_schema import ChatRequest, ScopeClassification
from services.domain_guard_service import domain_guard
from services.filter_service import FilterService
from services.intent_service import AIIntent, IntentService
from services.prompt_service import PromptService
from utils.ai_cache import ai_response_cache
from utils.ai_metrics import AIMetricRecord, ai_metrics


logger = logging.getLogger("TenderSystem.AI")


class AIService:
    def __init__(
        self,
        repo: TenderRepository,
        client: TarqaAIClient = tarqa_client,
        intent_service: IntentService | None = None,
        filter_service: FilterService | None = None,
        prompt_service: PromptService | None = None,
    ) -> None:
        self.repo = repo
        self.client = client
        self.intent_service = intent_service or IntentService()
        self.filter_service = filter_service or FilterService()
        self.prompt_service = prompt_service or PromptService()

    async def chat(
        self,
        request: ChatRequest,
        current_user: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        trace_id = f"AI_TRACE_{uuid.uuid4().hex[:8].upper()}"
        started = time.perf_counter()
        db_ms = 0.0
        ai_ms = 0.0
        model = ""
        intent = AIIntent.QUESTION
        cache_hit = False

        user_id = current_user.get("id") if current_user else "anonymous"
        user_role = current_user.get("role") if current_user else "Client"

        raw_user_message = next((m.text for m in reversed(request.messages) if m.sender == "user"), "").strip()

        # Step 1: Domain Scope Guard Classification
        scope, sanitized_query = domain_guard.classify_scope(raw_user_message)

        logger.info(f"[{trace_id}] User ID: {user_id}, Role: {user_role}")
        logger.info(f"[{trace_id}] Original User Message: '{raw_user_message[:100]}'")
        logger.info(f"[{trace_id}] Scope Classification: {scope.value.upper()}")

        # Step 2: Handle Pure OUT_OF_SCOPE Queries Immediately
        if scope == ScopeClassification.OUT_OF_SCOPE:
            redirect_msg = domain_guard.get_out_of_scope_redirect()
            logger.info(f"[{trace_id}] Action: Pure OUT_OF_SCOPE detected -> Returning fixed tender-only redirect.")
            return {
                "reply": redirect_msg,
                "meta": {
                    "trace_id": trace_id,
                    "scope": scope.value,
                    "model": "scope_guard_redirect",
                    "cache_hit": False
                }
            }

        # Step 3: Handle MIXED or IN_SCOPE Queries
        effective_query = sanitized_query if scope == ScopeClassification.MIXED else raw_user_message
        if scope == ScopeClassification.MIXED:
            logger.info(f"[{trace_id}] Action: MIXED query detected -> Sanitized Tender Query: '{effective_query}'")

        has_history = len(request.messages) > 1
        filters: Dict[str, Any] = {}
        tenders: List[Dict[str, Any]] = []
        total_matches = 0
        explicit_nonexistent_tender = False

        try:
            intent = self.intent_service.classify(effective_query, has_history=has_history)
            
            if intent not in {AIIntent.GREETING, AIIntent.OFF_TOPIC}:
                db_started = time.perf_counter()
                
                # Check for explicit Tender ID candidates in message
                candidate_ids = self.intent_service.extract_tender_id_candidates(effective_query)
                found_by_id = None
                
                for cid in candidate_ids:
                    t_record = self.repo.get_tender_by_id(cid)
                    if t_record:
                        found_by_id = t_record
                        break

                if found_by_id:
                    tenders = [found_by_id]
                    total_matches = 1
                    logger.info(f"[{trace_id}] Database Retrieval: Found exact Tender ID match '{found_by_id.get('tender_id')}' in PostgreSQL.")
                elif candidate_ids and not found_by_id:
                    explicit_nonexistent_tender = True
                    logger.info(f"[{trace_id}] Database Retrieval: Candidate Tender ID(s) {candidate_ids} NOT found in PostgreSQL database.")
                else:
                    filters = self.filter_service.extract(effective_query)
                    tenders, total_matches = self.repo.get_tenders_paginated(page=1, limit=25, **filters)
                    if not tenders and filters:
                        tenders, total_matches = self.repo.get_tenders_paginated(page=1, limit=20)
                        filters = {}
                    logger.info(f"[{trace_id}] Database Retrieval: Fetched {len(tenders)} tenders (Total matches: {total_matches}).")

                db_ms = self._elapsed_ms(db_started)

            # If user explicitly asked for a Tender ID that doesn't exist in DB, return grounding clarification
            if explicit_nonexistent_tender:
                clarification_msg = "I couldn't find this tender in the available TenderSathi data. Please provide a valid Tender ID or a more specific tender title."
                logger.info(f"[{trace_id}] Action: Non-existent Tender ID requested -> Returning database grounding clarification.")
                return {
                    "reply": clarification_msg,
                    "meta": {
                        "trace_id": trace_id,
                        "scope": scope.value,
                        "model": "db_grounding_clarification",
                        "cache_hit": False
                    }
                }

            cache_key = self._cache_key(intent, effective_query, filters, tenders)
            cached = ai_response_cache.get(cache_key)
            if cached:
                cache_hit = True
                model = cached.get("model", "cache")
                logger.info(f"[{trace_id}] AI Response: Cache Hit!")
                return {"reply": cached["reply"], "meta": self._meta(intent, filters, model, cache_hit, trace_id)}

            conversation_summary = self.prompt_service.summarize_conversation(request.messages)
            system_prompt = self.prompt_service.build_prompt(
                intent=intent,
                tenders=tenders,
                total_matches=total_matches,
                filters=filters,
                conversation_summary=conversation_summary,
            )

            # Build messages using effective_query for the final user message
            ai_messages = self._build_ai_messages(system_prompt, request, effective_query)
            
            logger.info(f"[{trace_id}] AI Request Initiated to Provider (TarqaAI)...")
            ai_started = time.perf_counter()
            ai_response = await self.client.chat(ai_messages, intent=intent)
            ai_ms = self._elapsed_ms(ai_started)
            model = ai_response.get("model", "")
            raw_reply = ai_response["reply"]

            logger.info(f"[{trace_id}] AI Response Received (Status: Success, Model: {model}).")

            # Step 4: Server-Side Output Guard Validation
            is_valid_output = domain_guard.validate_output(raw_reply)
            if is_valid_output:
                logger.info(f"[{trace_id}] Output Scope Validation Result: VALIDATED_OK.")
                final_reply = raw_reply
            else:
                logger.warning(f"[{trace_id}] Output Scope Validation Result: REJECTED_OFF_TOPIC -> Substituting safe tender redirect.")
                final_reply = domain_guard.get_out_of_scope_redirect()

            ai_response_cache.set(cache_key, {"reply": final_reply, "model": model})
            self._record_metric(intent, model, True, db_ms, ai_ms, started, cache_hit, ai_response)

            return {"reply": final_reply, "meta": self._meta(intent, filters, model, cache_hit, trace_id)}

        except TarqaAIError as exc:
            self._record_metric(intent, model, False, db_ms, ai_ms, started, cache_hit, error=str(exc))
            logger.warning(f"[{trace_id}] AI Provider Failure: {exc}. Utilizing PostgreSQL database fallback.")
            if tenders:
                fallback_reply = self._format_db_tenders_fallback(intent, tenders, total_matches)
                return {"reply": fallback_reply, "meta": {"trace_id": trace_id, "status": "db_grounded_fallback", "model": "postgresql_db"}}
            else:
                fallback_msg = "I'm currently unable to retrieve the required tender information. Please try again in a moment or provide the Tender ID, state, or tender title."
                return {"reply": fallback_msg, "meta": {"trace_id": trace_id, "error": str(exc), "status": "provider_fallback"}}
        except Exception as exc:
            self._record_metric(intent, model, False, db_ms, ai_ms, started, cache_hit, error=str(exc))
            logger.exception(f"[{trace_id}] AI Service Unhandled Failure: {exc}")
            if tenders:
                fallback_reply = self._format_db_tenders_fallback(intent, tenders, total_matches)
                return {"reply": fallback_reply, "meta": {"trace_id": trace_id, "status": "db_grounded_fallback", "model": "postgresql_db"}}
            else:
                fallback_msg = "I'm currently unable to retrieve the required tender information. Please try again in a moment or provide the Tender ID, state, or tender title."
                return {"reply": fallback_msg, "meta": {"trace_id": trace_id, "error": "unexpected_error", "status": "provider_fallback"}}

    def _format_db_tenders_fallback(self, intent: AIIntent, tenders: List[Dict[str, Any]], total_matches: int) -> str:
        lines = [f"### TenderSathi Intelligence Summary ({len(tenders)} of {total_matches} Matching Records Found)\n"]
        lines.append("| Tender ID | Title | Department | State | Budget | EMD | Closing Date |")
        lines.append("| --- | --- | --- | --- | --- | --- | --- |")
        for t in tenders[:10]:
            tid = t.get("tender_id", "N/A")
            title = (t.get("title") or "N/A")[:45]
            dept = (t.get("department") or "N/A")[:30]
            st = t.get("state", "N/A")
            val = t.get("value_formatted") or t.get("tender_value") or "N/A"
            emd = t.get("emd") or "Refer NIT"
            cdate = t.get("closing_date") or "N/A"
            lines.append(f"| **{tid}** | {title} | {dept} | {st} | {val} | {emd} | {cdate} |")
        lines.append("\n*Data retrieved directly from authoritative TenderSathi PostgreSQL database.*")
        return "\n".join(lines)

    def _build_ai_messages(
        self,
        system_prompt: str,
        request: ChatRequest,
        effective_query: str,
    ) -> List[Dict[str, str]]:
        recent_messages = request.messages[-8:]
        messages = [{"role": "system", "content": system_prompt}]
        for msg in recent_messages[:-1]:
            messages.append({"role": "user" if msg.sender == "user" else "assistant", "content": msg.text})
        # Insert effective_query as the latest user message
        messages.append({"role": "user", "content": effective_query})
        return messages

    def _cache_key(
        self,
        intent: AIIntent,
        message: str,
        filters: Dict[str, Any],
        tenders: List[Dict[str, Any]],
    ) -> str:
        tender_ids = [str(t.get("tender_id")) for t in tenders[:10]]
        raw = json.dumps(
            {
                "intent": intent.value,
                "message": message.strip().lower(),
                "filters": filters,
                "tenders": tender_ids,
            },
            sort_keys=True,
        )
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def _record_metric(
        self,
        intent: AIIntent,
        model: str,
        success: bool,
        db_ms: float,
        ai_ms: float,
        started: float,
        cache_hit: bool,
        ai_response: Dict[str, Any] | None = None,
        error: str | None = None,
    ) -> None:
        ai_response = ai_response or {}
        ai_metrics.record(
            AIMetricRecord(
                intent=intent.value,
                model=model or "unknown",
                success=success,
                db_ms=db_ms,
                ai_ms=ai_ms,
                total_ms=self._elapsed_ms(started),
                input_tokens=int(ai_response.get("input_tokens") or 0),
                output_tokens=int(ai_response.get("output_tokens") or 0),
                cost_inr=0.0,
                cache_hit=cache_hit,
                error=error,
            )
        )

    @staticmethod
    def _elapsed_ms(started: float) -> float:
        return (time.perf_counter() - started) * 1000

    @staticmethod
    def _meta(
        intent: AIIntent,
        filters: Dict[str, Any],
        model: str,
        cache_hit: bool,
        trace_id: str = "",
    ) -> Dict[str, Any]:
        return {
            "trace_id": trace_id,
            "intent": intent.value,
            "filters": filters,
            "model": model,
            "cache_hit": cache_hit,
        }


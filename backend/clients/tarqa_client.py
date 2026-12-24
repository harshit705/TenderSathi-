"""
Shared TarqaAI/OpenAI-compatible client with retries and model routing.
"""
import asyncio
import os
from typing import Any, Dict, List, Optional

import httpx

from services.intent_service import AIIntent


class TarqaAIError(RuntimeError):
    pass


class TarqaAIClient:
    def __init__(self) -> None:
        self.base_url = os.environ.get("OPENROUTER_BASE_URL", "https://openrouter.ai").rstrip("/")
        self.api_key = os.environ.get("OPENROUTER_API_KEY", "")
        self.default_model = os.environ.get("OPENROUTER_MODEL", "openai/gpt-4o-mini")
        self.fallback_model = os.environ.get("OPENROUTER_FALLBACK_MODEL", "google/gemini-2.0-flash-001")
        self._client: Optional[httpx.AsyncClient] = None

    async def start(self) -> None:
        if self._client is None:
            self._client = httpx.AsyncClient(
                timeout=45.0,
                limits=httpx.Limits(max_connections=100, max_keepalive_connections=20),
            )

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    def model_for_intent(self, intent: AIIntent) -> str:
        env_key = f"OPENROUTER_MODEL_{intent.value.upper()}"
        configured = os.environ.get(env_key)
        if configured:
            return configured
        defaults = {
            AIIntent.GREETING: self.fallback_model,
            AIIntent.OFF_TOPIC: self.fallback_model,
            AIIntent.SEARCH: os.environ.get("OPENROUTER_MODEL_SEARCH", self.default_model),
            AIIntent.COMPARISON: os.environ.get("OPENROUTER_MODEL_COMPARISON", self.default_model),
            AIIntent.SUMMARY: os.environ.get("OPENROUTER_MODEL_SUMMARY", self.fallback_model),
        }
        return defaults.get(intent, self.default_model)

    async def chat(
        self,
        messages: List[Dict[str, str]],
        intent: AIIntent,
        max_tokens: int = 1000,
    ) -> Dict[str, Any]:
        if not self.api_key:
            raise TarqaAIError("AI Assistant is currently offline because OPENROUTER_API_KEY is not configured.")
        await self.start()
        model = self.model_for_intent(intent)
        try:
            return await self._post_with_retries(messages, model, max_tokens)
        except TarqaAIError as exc:
            if "model" in str(exc).lower() and model != self.fallback_model:
                return await self._post_with_retries(messages, self.fallback_model, max_tokens)
            raise

    async def _post_with_retries(
        self,
        messages: List[Dict[str, str]],
        model: str,
        max_tokens: int,
        attempts: int = 3,
    ) -> Dict[str, Any]:
        assert self._client is not None
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {"model": model, "messages": messages, "max_tokens": max_tokens}
        last_error: Optional[Exception] = None

        for attempt in range(1, attempts + 1):
            try:
                response = await self._client.post(
                    f"{self.base_url}/api/v1/chat/completions",
                    headers=headers,
                    json=payload,
                )
                if response.status_code >= 500 or response.status_code in {408, 429}:
                    raise TarqaAIError(f"TarqaAI transient error {response.status_code}: {response.text}")
                if response.status_code != 200:
                    raise TarqaAIError(self._extract_error(response))
                return self._parse_response(response.json(), model)
            except (httpx.RequestError, TarqaAIError) as exc:
                last_error = exc
                if attempt == attempts:
                    break
                await asyncio.sleep(0.4 * attempt)

        raise TarqaAIError(str(last_error) if last_error else "TarqaAI request failed.")

    @staticmethod
    def _extract_error(response: httpx.Response) -> str:
        try:
            return response.json().get("error", {}).get("message", response.text)
        except Exception:
            return response.text

    @staticmethod
    def _parse_response(data: Dict[str, Any], model: str) -> Dict[str, Any]:
        if "choices" in data:
            reply = data["choices"][0]["message"]["content"]
        elif "message" in data:
            reply = data["message"]
        else:
            raise TarqaAIError(f"TarqaAI API returned an unrecognized response shape: {data}")

        usage = data.get("usage") or {}
        return {
            "reply": reply,
            "model": model,
            "input_tokens": int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0),
            "output_tokens": int(usage.get("completion_tokens") or usage.get("output_tokens") or 0),
        }


tarqa_client = TarqaAIClient()

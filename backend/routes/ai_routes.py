"""
ai_routes.py - FastAPI routes for TenderSathi AI Copilot / Assistant.
"""
from fastapi import APIRouter, Depends, HTTPException

from dependencies import get_repository, get_current_user
from repositories.tender_repository import TenderRepository
from schemas.ai_schema import ChatRequest
from services.ai_service import AIService
from utils.ai_metrics import ai_metrics


router = APIRouter(prefix="/ai", tags=["AI Copilot"])


@router.post("/chat")
async def chat_with_copilot(
    request: ChatRequest,
    current_user: dict = Depends(get_current_user),
    repo: TenderRepository = Depends(get_repository),
):
    try:
        return await AIService(repo).chat(request, current_user=current_user)
    except TarqaAIError as exc:
        return {
            "reply": "I'm currently unable to retrieve the required tender information. Please try again in a moment or provide the Tender ID, state, or tender title.",
            "meta": {"error": str(exc), "status": "provider_fallback"}
        }
    except Exception as exc:
        return {
            "reply": "I'm currently unable to retrieve the required tender information. Please try again in a moment or provide the Tender ID, state, or tender title.",
            "meta": {"error": "unexpected_error", "status": "provider_fallback"}
        }


@router.get("/metrics")
async def get_ai_metrics(
    current_user: dict = Depends(get_current_user),
):
    return ai_metrics.snapshot()


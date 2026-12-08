"""
client_request_routes.py — Client → Analyst request queue endpoints.
"""
from fastapi import APIRouter, Depends
from typing import Optional
from schemas.tender_schema import StandardResponse
from schemas.erp_schema import ClientRequestCreate, ClientRequestReply
from repositories.erp_repository import ERPRepository
from dependencies import get_erp_repository

router = APIRouter(prefix="/erp/client-requests", tags=["Client Requests"])


@router.get("", response_model=StandardResponse)
async def list_client_requests(
    analyst: Optional[str] = None,
    erp: ERPRepository = Depends(get_erp_repository),
):
    return StandardResponse(success=True, message="OK", data=erp.get_client_requests(analyst_filter=analyst))


@router.post("", response_model=StandardResponse)
async def create_client_request(body: ClientRequestCreate, erp: ERPRepository = Depends(get_erp_repository)):
    erp.create_client_request(body.model_dump())
    return StandardResponse(success=True, message="Request submitted", data=None)


@router.put("/{request_id}/reply", response_model=StandardResponse)
async def reply_to_request(
    request_id: str,
    body: ClientRequestReply,
    erp: ERPRepository = Depends(get_erp_repository),
):
    erp.reply_to_client_request(request_id, body.answer, body.answered_at)
    return StandardResponse(success=True, message="Reply saved", data=None)

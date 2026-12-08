"""
competitor_routes.py — Competitor profile listing endpoint.
"""
from fastapi import APIRouter, Depends
from schemas.tender_schema import StandardResponse
from repositories.erp_repository import ERPRepository
from dependencies import get_erp_repository

router = APIRouter(prefix="/erp/competitors", tags=["Competitor Analysis"])


@router.get("", response_model=StandardResponse)
async def list_competitors(erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_competitors())

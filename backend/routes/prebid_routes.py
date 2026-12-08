"""
prebid_routes.py — Pre-bid query management endpoints.
"""
from fastapi import APIRouter, Depends
from typing import Optional
from schemas.tender_schema import StandardResponse
from schemas.erp_schema import PreBidQueryCreate
from repositories.erp_repository import ERPRepository
from dependencies import get_erp_repository

router = APIRouter(prefix="/erp/prebid-queries", tags=["Pre-Bid Queries"])


@router.get("", response_model=StandardResponse)
async def list_prebid_queries(
    analyst: Optional[str] = None,
    erp: ERPRepository = Depends(get_erp_repository),
):
    return StandardResponse(success=True, message="OK", data=erp.get_prebid_queries(analyst_filter=analyst))


@router.post("", response_model=StandardResponse)
async def create_prebid_query(body: PreBidQueryCreate, erp: ERPRepository = Depends(get_erp_repository)):
    erp.create_prebid_query(body.model_dump())
    return StandardResponse(success=True, message="Query created", data=None)

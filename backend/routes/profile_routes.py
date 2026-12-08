"""
profile_routes.py — Company profile GET/PUT endpoints.
"""
from fastapi import APIRouter, Depends
from schemas.tender_schema import StandardResponse
from schemas.erp_schema import CompanyProfileUpsert
from repositories.erp_repository import ERPRepository
from dependencies import get_erp_repository

router = APIRouter(prefix="/erp/profile", tags=["Company Profile"])


@router.get("", response_model=StandardResponse)
async def get_profile(username: str, erp: ERPRepository = Depends(get_erp_repository)):
    profile = erp.get_company_profile(username)
    return StandardResponse(success=True, message="OK", data=profile)


@router.put("", response_model=StandardResponse)
async def upsert_profile(body: CompanyProfileUpsert, erp: ERPRepository = Depends(get_erp_repository)):
    erp.upsert_company_profile(body.username, body.profile_json)
    return StandardResponse(success=True, message="Profile saved", data=None)

"""
cms_routes.py — CMS content endpoints for landing page components.
"""
from fastapi import APIRouter, Depends
from schemas.tender_schema import StandardResponse
from schemas.erp_schema import CmsContentUpdate
from repositories.erp_repository import ERPRepository
from dependencies import get_erp_repository

router = APIRouter(prefix="/cms", tags=["CMS"])


@router.get("/features", response_model=StandardResponse)
async def get_features(erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_cms_content("feature"))


@router.get("/roles", response_model=StandardResponse)
async def get_roles(erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_cms_content("role"))


@router.get("/workflow-steps", response_model=StandardResponse)
async def get_workflow_steps(erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_cms_content("workflow_step"))


@router.get("/dashboard-preview", response_model=StandardResponse)
async def get_dashboard_preview(erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_cms_content("dashboard_preview"))


@router.get("/company-logos", response_model=StandardResponse)
async def get_company_logos(erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_cms_content("company_logo"))


@router.put("/{content_type}", response_model=StandardResponse)
async def update_cms_content(
    content_type: str,
    body: CmsContentUpdate,
    erp: ERPRepository = Depends(get_erp_repository),
):
    erp.upsert_cms_content(content_type, body.sort_order, body.data_json)
    return StandardResponse(success=True, message="CMS content updated", data=None)

"""
billing_routes.py — Billing plans, invoices, and current plan endpoints.
"""
from fastapi import APIRouter, Depends
from schemas.tender_schema import StandardResponse
from schemas.erp_schema import InvoiceCreate, CurrentPlanUpdate
from repositories.erp_repository import ERPRepository
from dependencies import get_erp_repository

router = APIRouter(prefix="/erp/billing", tags=["Billing"])


@router.get("/plans", response_model=StandardResponse)
async def get_billing_plans(erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_billing_plans())


@router.get("/invoices", response_model=StandardResponse)
async def get_invoices(username: str, erp: ERPRepository = Depends(get_erp_repository)):
    return StandardResponse(success=True, message="OK", data=erp.get_invoices(username))


@router.post("/invoices", response_model=StandardResponse)
async def create_invoice(body: InvoiceCreate, erp: ERPRepository = Depends(get_erp_repository)):
    erp.create_invoice(body.model_dump())
    return StandardResponse(success=True, message="Invoice created", data=None)


@router.get("/current-plan", response_model=StandardResponse)
async def get_current_plan(username: str, erp: ERPRepository = Depends(get_erp_repository)):
    plan = erp.get_current_plan(username)
    return StandardResponse(success=True, message="OK", data={"plan_name": plan})


@router.put("/current-plan", response_model=StandardResponse)
async def update_current_plan(body: CurrentPlanUpdate, erp: ERPRepository = Depends(get_erp_repository)):
    erp.set_current_plan(body.username, body.plan_name)
    return StandardResponse(success=True, message="Plan updated", data=None)

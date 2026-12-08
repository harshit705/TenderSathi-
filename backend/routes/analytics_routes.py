"""
analytics_routes.py — FastAPI routes for real-time tender statistics.
"""
from fastapi import APIRouter, Depends, HTTPException

from schemas.tender_schema import StandardResponse
from schemas.erp_schema import LoginEventCreate
from repositories.tender_repository import TenderRepository
from repositories.erp_repository import ERPRepository
from dependencies import get_repository, get_erp_repository

router = APIRouter(prefix="/analytics", tags=["Analytics & Stats"])


@router.get("", response_model=StandardResponse)
async def get_analytics(repo: TenderRepository = Depends(get_repository)):
    """
    Computes statistical aggregate totals, state coverage metrics, category trends,
    and value allocations for the frontend dashboard charts.
    """
    try:
        stats = repo.get_analytics_summary()
        if not stats:
            return StandardResponse(
                success=False,
                message="No data exists in the database to generate metrics.",
                data=None
            )
        return StandardResponse(success=True, message="Analytics data computed successfully", data=stats)
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": f"Failed to generate dashboard analytics: {str(e)}"})


@router.get("/system-metrics", response_model=StandardResponse)
async def get_system_metrics(erp_repo: ERPRepository = Depends(get_erp_repository)):
    """Returns daily login counts for the last 7 days from the login_events table."""
    try:
        data = erp_repo.get_system_metrics_by_day()
        return StandardResponse(success=True, message="Metrics fetched", data=data)
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})


@router.get("/revenue", response_model=StandardResponse)
async def get_revenue(erp_repo: ERPRepository = Depends(get_erp_repository)):
    """Returns monthly revenue totals from billing_invoices."""
    try:
        data = erp_repo.get_revenue_by_month()
        return StandardResponse(success=True, message="Revenue data fetched", data=data)
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})


@router.get("/crawl-rate", response_model=StandardResponse)
async def get_crawl_rate(erp_repo: ERPRepository = Depends(get_erp_repository)):
    """Returns daily crawl counts from scraper_logs."""
    try:
        data = erp_repo.get_crawl_rate_by_day()
        return StandardResponse(success=True, message="Crawl rate data fetched", data=data)
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})


@router.post("/login-event", response_model=StandardResponse)
async def record_login_event(
    body: LoginEventCreate,
    erp_repo: ERPRepository = Depends(get_erp_repository),
):
    """Records a login event for analytics tracking."""
    try:
        erp_repo.record_login_event(body.username, body.duration_minutes)
        return StandardResponse(success=True, message="Login event recorded", data=None)
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

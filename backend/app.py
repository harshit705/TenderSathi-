"""
app.py — Unified Production FastAPI Application for TenderSathi.
Exposes a modern `/api` modular layer and supports all legacy endpoints with full CORS enabling.
"""
import os
from fastapi import FastAPI, BackgroundTasks, HTTPException, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional
from datetime import datetime

from logger import setup_logger
from dependencies import get_db, require_admin_or_scrape_secret
from clients.tarqa_client import tarqa_client

from routes import (
    tender_routes, analytics_routes, scraper_routes, support_routes, auth_routes,
    erp_routes, client_request_routes, prebid_routes, billing_routes,
    profile_routes, competitor_routes, cms_routes, ai_routes,
)

logger = setup_logger("TenderSystem.API")

app = FastAPI(
    title="TenderSathi Procurement Intelligence API",
    description="Enterprise-grade production API to orchestrate eProcurement scraping, view clean records, and analyze government procurement metrics.",
    version="3.0.0"
)

# ----------------------------------------------------
# CORS Middleware (Allowing Next.js UI to fetch data)
# ----------------------------------------------------
# Default allowed origins for development and production
default_origins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://dev.tendersathi.xyz",
    "https://dev.tendersathi.xyz",
    "http://tendersathi.xyz",
    "https://tendersathi.xyz",
    "http://www.tendersathi.xyz",
    "https://www.tendersathi.xyz",
]

# Allow overriding/appending via environment variable
env_origins = os.environ.get("TENDER_CORS_ORIGINS", "")
allowed_origins = list(default_origins)
if env_origins:
    allowed_origins.extend([origin.strip() for origin in env_origins.split(",") if origin.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----------------------------------------------------
# Mount New Standardized APIRouters under /api
# ----------------------------------------------------
app.include_router(tender_routes.router, prefix="/api")
app.include_router(analytics_routes.router, prefix="/api")
app.include_router(scraper_routes.router, prefix="/api")
app.include_router(support_routes.router, prefix="/api")
app.include_router(auth_routes.router)
app.include_router(erp_routes.router, prefix="/api")
app.include_router(client_request_routes.router, prefix="/api")
app.include_router(prebid_routes.router, prefix="/api")
app.include_router(billing_routes.router, prefix="/api")
app.include_router(profile_routes.router, prefix="/api")
app.include_router(competitor_routes.router, prefix="/api")
app.include_router(cms_routes.router, prefix="/api")
app.include_router(ai_routes.router, prefix="/api")


@app.on_event("startup")
async def startup_ai_client():
    await tarqa_client.start()


@app.on_event("shutdown")
async def shutdown_ai_client():
    await tarqa_client.close()

# ----------------------------------------------------
# Legacy Routes (Full Backward Compatibility)
# ----------------------------------------------------
@app.get("/", tags=["Legacy Integration"])
async def root(db=Depends(get_db)):
    """Health check showing database configuration and active routers."""
    db_type = db.db_type
    return {
        "status": "online",
        "system": "TenderSathi Procurement Pipeline",
        "database_type": db_type,
        "endpoints": {
            "api_tenders": "/api/tenders (GET)",
            "api_analytics": "/api/analytics (GET)",
            "api_scrapers": "/api/scrapers/status (GET)",
            "legacy_tenders": "/tenders (GET)",
            "legacy_stats": "/stats (GET)",
            "legacy_download": "/download (GET)"
        }
    }


@app.post("/scrape", tags=["Legacy Integration"])
async def trigger_scrape_legacy(
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(require_admin_or_scrape_secret),
):
    """Triggers scraping pipeline and routes to standard worker."""
    from routes.scraper_routes import trigger_scrape_job
    return await trigger_scrape_job(background_tasks, current_user)


@app.get("/tenders", tags=["Legacy Integration"])
async def get_tenders_legacy(
    state: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    min_value: Optional[float] = Query(None),
    limit: int = Query(50),
    offset: int = Query(0),
    db=Depends(get_db)
):
    """Retrieves tenders using standard paginated queries."""
    from repositories.tender_repository import TenderRepository
    repo = TenderRepository(db)
    # Convert offset to page numbers for pagination standard
    page = (offset // limit) + 1
    tenders, total_records = repo.get_tenders_paginated(
        page=page,
        limit=limit,
        state=state,
        department=department,
        min_value=min_value
    )
    return {
        "count": len(tenders),
        "limit": limit,
        "offset": offset,
        "data": tenders
    }


@app.get("/stats", tags=["Legacy Integration"])
async def get_stats_legacy(db=Depends(get_db)):
    """Returns analytics payload."""
    from repositories.tender_repository import TenderRepository
    repo = TenderRepository(db)
    stats = repo.get_analytics_summary()
    if not stats:
        raise HTTPException(status_code=500, detail="Database table records unavailable.")
    
    # Adapt to legacy schema expectations
    return {
        "overall": stats["overall"],
        "portals_breakdown": stats["portals_breakdown"],
        "status_distribution": stats["status_distribution"]
    }


@app.get("/download", tags=["Legacy Integration"])
async def download_file(
    format: str = Query("xlsx", pattern="^(xlsx|csv|json)$"),
    db=Depends(get_db)
):
    """Downloads dynamically generated compilation exports."""
    current_month = datetime.now().strftime("%Y_%m")
    filename = f"tenders_{current_month}.{format}"
    
    # Get dataframe directly from database
    from repositories.tender_repository import TenderRepository
    tender_repo = TenderRepository(db)
    export_df = tender_repo.get_export_dataframe()
    if export_df.empty:
        raise HTTPException(
            status_code=404, 
            detail="No data available to export."
        )

    import io
    from fastapi.responses import StreamingResponse

    if format == "xlsx":
        from utils.excel_formatter import create_styled_excel
        stream = io.BytesIO()
        create_styled_excel(export_df, stream)
        stream.seek(0)
        return StreamingResponse(
            stream,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
        
    elif format == "csv":
        import csv
        stream = io.StringIO()
        export_df.to_csv(
            stream,
            index=False,
            encoding="utf-8-sig",
            quoting=csv.QUOTE_ALL,
            lineterminator="\n"
        )
        stream.seek(0)
        # StreamingResponse expects bytes, so we can encode the StringIO or use BytesIO
        bytes_stream = io.BytesIO(stream.getvalue().encode('utf-8-sig'))
        return StreamingResponse(
            bytes_stream,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
        
    else: # json
        import json
        json_records = export_df.to_dict(orient="records")
        json_str = json.dumps(json_records, indent=4, ensure_ascii=False)
        bytes_stream = io.BytesIO(json_str.encode('utf-8'))
        return StreamingResponse(
            bytes_stream,
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

# Auto-reload verification comment

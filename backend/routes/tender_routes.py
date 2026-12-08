"""
tender_routes.py — FastAPI routes for Tender retrieval.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from typing import Optional
from repositories.tender_repository import TenderRepository
import math

from schemas.tender_schema import StandardResponse, PaginationMetadata
from dependencies import get_repository

router = APIRouter(prefix="/tenders", tags=["Tenders Core"])


@router.get("", response_model=StandardResponse)
async def get_tenders(
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=500, description="Records per page"),
    search: Optional[str] = Query(None, description="Search term for Tender ID, Title or Location"),
    state: Optional[str] = Query(None, description="Filter by state name (e.g. 'Rajasthan')"),
    department: Optional[str] = Query(None, description="Filter by department name (partial match)"),
    category: Optional[str] = Query(None, description="Filter by category ('Goods', 'Services', 'Works')"),
    min_value: Optional[float] = Query(None, description="Minimum tender value in INR"),
    max_value: Optional[float] = Query(None, description="Maximum tender value in INR"),
    closing_soon: Optional[bool] = Query(None, description="Filter tenders closing in next 7 days"),
    sort_by: str = Query("publish_date", description="Field to sort by ('publish_date', 'closing_date', 'tender_value')"),
    sort_order: str = Query("DESC", description="Sort order ('ASC' or 'DESC')"),
    include_expired: bool = Query(False, description="Whether to include expired tenders in the results"),
    repo: TenderRepository = Depends(get_repository)
):
    """
    Retrieves standard formatted tenders from the database with pagination, sorting, search and deep filter criteria.
    """
    try:
        tenders, total_records = repo.get_tenders_paginated(
            page=page,
            limit=limit,
            search=search,
            state=state,
            department=department,
            category=category,
            min_value=min_value,
            max_value=max_value,
            closing_soon=closing_soon,
            sort_by=sort_by,
            sort_order=sort_order,
            include_expired=include_expired
        )

        total_pages = math.ceil(total_records / limit) if total_records > 0 else 0

        pagination = PaginationMetadata(
            page=page,
            limit=limit,
            total_records=total_records,
            total_pages=total_pages
        )

        return StandardResponse(
            success=True,
            message="Tenders fetched successfully",
            data=tenders,
            pagination=pagination
        )

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Failed to fetch tenders: {str(e)}",
                data=[]
            ).model_dump()
        )


@router.get("/{tender_id}", response_model=StandardResponse)
async def get_tender_by_id(
    tender_id: str,
    repo: TenderRepository = Depends(get_repository)
):
    """
    Fetches detailed metrics and dates for a single tender record by its ID.
    """
    try:
        tender = repo.get_tender_by_id(tender_id)
        if not tender:
            return StandardResponse(
                success=False,
                message=f"Tender with ID '{tender_id}' not found.",
                data=None
            )
        
        return StandardResponse(
            success=True,
            message="Tender details retrieved successfully",
            data=tender
        )

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Database query failure: {str(e)}",
                data=None
            ).model_dump()
        )


@router.get("/{tender_id}/similar", response_model=StandardResponse)
async def get_similar_tenders(
    tender_id: str,
    repo: TenderRepository = Depends(get_repository)
):
    """
    Returns up to 6 tenders similar to the given one (same state + category).
    Used to populate the 'Similar Tenders' section on the Tender Detail page.
    """
    try:
        # First fetch the source tender to get state + category
        source = repo.get_tender_by_id(tender_id)
        if not source:
            return StandardResponse(
                success=False,
                message=f"Source tender '{tender_id}' not found.",
                data=[]
            )

        similar = repo.get_similar_tenders(
            tender_id=tender_id,
            state=source.get("state", ""),
            category=source.get("tender_category", ""),
            limit=6
        )

        return StandardResponse(
            success=True,
            message=f"Found {len(similar)} similar tenders",
            data=similar
        )

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Failed to fetch similar tenders: {str(e)}",
                data=[]
            ).model_dump()
        )

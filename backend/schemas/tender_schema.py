"""
tender_schema.py — Pydantic schemas for standardized API requests and responses.
"""
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any


# Standard pagination response metadata
class PaginationMetadata(BaseModel):
    page: int = Field(..., description="Current page number")
    limit: int = Field(..., description="Records per page")
    total_records: int = Field(..., description="Total records matching filters")
    total_pages: int = Field(..., description="Total pages available")


# Standardized API response wrapper
class StandardResponse(BaseModel):
    success: bool = Field(True, description="Indicates if request succeeded")
    message: str = Field(..., description="Response message or explanation")
    data: Any = Field(..., description="Response payload")
    pagination: Optional[PaginationMetadata] = Field(None, description="Pagination metadata if applicable")


# Tender item schema matching our database fields
class TenderResponseModel(BaseModel):
    tender_id: str
    state: str
    department: str
    title: str
    publish_date: str
    closing_date: str
    opening_date: Optional[str] = None
    tender_value: Optional[float] = None
    value_formatted: Optional[str] = None
    emd: Optional[str] = None
    status: Optional[str] = None
    location: Optional[str] = None
    pdf_link: Optional[str] = None
    details_link: Optional[str] = None
    source_website: str
    scraped_at: str
    tender_category: str
    last_updated: Optional[str] = None
    # Extended detail-page fields
    work_description: Optional[str] = None
    eligibility: Optional[str] = None
    contract_type: Optional[str] = None
    tender_type: Optional[str] = None
    product_category: Optional[str] = None
    tender_fee: Optional[str] = None
    emd_percentage: Optional[str] = None
    bid_validity_days: Optional[str] = None
    period_of_work_days: Optional[str] = None
    pincode: Optional[str] = None

    class Config:
        from_attributes = True


# Detailed analytics metrics schema
class AnalyticsOverview(BaseModel):
    total_records: int
    unique_departments: int
    total_value_inr: float
    average_value_inr: float
    maximum_value_inr: float


class AnalyticsResponseModel(BaseModel):
    overall: AnalyticsOverview
    portals_breakdown: Dict[str, int]
    category_distribution: Dict[str, int]
    status_distribution: Dict[str, int]


# Scraper monitoring logs item
class ScraperLogModel(BaseModel):
    portal_name: str
    status: str
    run_time: str
    records_found: int
    records_upserted: int
    failed_rows: int
    duration_seconds: float
    error_message: Optional[str] = None

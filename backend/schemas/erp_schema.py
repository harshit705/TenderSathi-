"""
erp_schema.py — Pydantic request/response models for all ERP endpoints.
"""
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class ErpBidCreatePayload(BaseModel):
    tender_id: str = Field(..., description="ID of the selected tender from tenders table")
    stage: Optional[str] = Field("applied", description="Initial stage for the bid: applied or draft")
    match_score: int = Field(75, ge=0, le=100, description="Compliance match score percentage 0-100")


class ErpBidStageUpdatePayload(BaseModel):
    stage: str = Field(..., description="Target bid stage: applied, review, qualified, awarded, rejected")



class ERPTenderUpsert(BaseModel):
    tender_id: str
    fields: Dict[str, Any]


class AuditDocCreate(BaseModel):
    id: str
    client: str
    doc_type: str
    file: str
    status: Optional[str] = "Pending"
    date: str
    notes: Optional[str] = None
    assigned_analyst: Optional[str] = None
    verified_date: Optional[str] = None


class AuditDocUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    assigned_analyst: Optional[str] = None
    verified_date: Optional[str] = None


class AuditLogCreate(BaseModel):
    id: str
    client: str
    doc_type: str
    file: str
    status: str
    assigned_analyst: Optional[str] = None
    verified_date: Optional[str] = None
    remarks: Optional[str] = None


class MemberCreate(BaseModel):
    id: str
    name: str
    email: str
    role: Optional[str] = "Viewer"
    status: Optional[str] = "Active"


class MemberUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    status: Optional[str] = None


class NotificationCreate(BaseModel):
    id: str
    type: str
    title: str
    body: str
    date: str
    color: Optional[str] = ""


class ActivityCreate(BaseModel):
    id: str
    time: str
    user_name: str
    action: str
    tender_id: Optional[str] = None


class AdminSettingsUpdate(BaseModel):
    threshold: int
    frequency: str
    retention: int


class ClientRequestCreate(BaseModel):
    id: str
    tender_id: str
    client_name: str
    request_type: str
    question: str
    created_at: str
    status: Optional[str] = "Pending"
    assigned_analyst: Optional[str] = None


class ClientRequestReply(BaseModel):
    answer: str
    answered_at: str


class PreBidQueryCreate(BaseModel):
    id: str
    tender_id: str
    question: str
    created_by: str
    created_at: str
    status: Optional[str] = "Draft"


class InvoiceCreate(BaseModel):
    invoice_id: str
    client_username: str
    date: str
    amount: int
    status: Optional[str] = "Paid"


class CurrentPlanUpdate(BaseModel):
    username: str
    plan_name: str


class CompanyProfileUpsert(BaseModel):
    username: str
    profile_json: str


class CalendarEventCreate(BaseModel):
    id: str
    tender_id: str
    title: str
    event_date: str
    event_time: Optional[str] = None


class CmsContentUpdate(BaseModel):
    sort_order: int
    data_json: str


class UserStatusUpdate(BaseModel):
    is_verified: bool


class LoginEventCreate(BaseModel):
    username: str
    duration_minutes: Optional[float] = 0.0

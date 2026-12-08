"""
erp_routes.py — ERP core CRUD endpoints (tenders, docs, members, notifications, activities, settings, calendar).
"""
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from schemas.tender_schema import StandardResponse
from schemas.erp_schema import (
    ERPTenderUpsert, AuditDocCreate, AuditDocUpdate, AuditLogCreate,
    MemberCreate, MemberUpdate, NotificationCreate, ActivityCreate,
    AdminSettingsUpdate, CalendarEventCreate, ErpBidCreatePayload, ErpBidStageUpdatePayload
)
from repositories.erp_repository import ERPRepository
from dependencies import (
    get_erp_repository, get_current_user,
    require_admin, require_analyst_or_admin, require_client_or_admin
)

logger = logging.getLogger("TenderSystem.ERPRoutes")

router = APIRouter(prefix="/erp", tags=["ERP"])



# --- Tenders ---

@router.get("/tenders", response_model=StandardResponse)
async def list_erp_tenders(
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    return StandardResponse(success=True, message="OK", data=erp.get_all_erp_tenders())


@router.put("/tenders", response_model=StandardResponse)
async def upsert_erp_tender(
    body: ERPTenderUpsert,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_analyst_or_admin)
):
    erp.upsert_erp_tender(body.tender_id, body.fields)
    return StandardResponse(success=True, message="Tender upserted", data=None)


# --- Audit Docs ---

@router.get("/audit-docs", response_model=StandardResponse)
async def list_audit_docs(
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    return StandardResponse(success=True, message="OK", data=erp.get_audit_docs())


@router.post("/audit-docs", response_model=StandardResponse)
async def create_audit_doc(
    body: AuditDocCreate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    erp.create_audit_doc(body.model_dump())
    return StandardResponse(success=True, message="Audit doc created", data=None)


@router.put("/audit-docs/{doc_id}", response_model=StandardResponse)
async def update_audit_doc(
    doc_id: str,
    body: AuditDocUpdate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_analyst_or_admin)
):
    fields = {k: v for k, v in body.model_dump().items() if v is not None}
    erp.update_audit_doc(doc_id, fields)
    return StandardResponse(success=True, message="Audit doc updated", data=None)


# --- Audit Logs ---

@router.get("/audit-logs", response_model=StandardResponse)
async def list_audit_logs(
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    return StandardResponse(success=True, message="OK", data=erp.get_audit_logs())


@router.post("/audit-logs", response_model=StandardResponse)
async def create_audit_log(
    body: AuditLogCreate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_admin)
):
    erp.create_audit_log(body.model_dump())
    return StandardResponse(success=True, message="Audit log created", data=None)


# --- Members ---

@router.get("/members", response_model=StandardResponse)
async def list_members(
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    return StandardResponse(success=True, message="OK", data=erp.get_members())


@router.post("/members", response_model=StandardResponse)
async def create_member(
    body: MemberCreate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    erp.create_member(body.model_dump())
    return StandardResponse(success=True, message="Member created", data=None)


@router.put("/members/{member_id}", response_model=StandardResponse)
async def update_member(
    member_id: str,
    body: MemberUpdate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    fields = {k: v for k, v in body.model_dump().items() if v is not None}
    erp.update_member(member_id, fields)
    return StandardResponse(success=True, message="Member updated", data=None)


@router.delete("/members/{member_id}", response_model=StandardResponse)
async def delete_member(
    member_id: str,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    erp.delete_member(member_id)
    return StandardResponse(success=True, message="Member deleted", data=None)


# --- Notifications ---

@router.get("/notifications", response_model=StandardResponse)
async def list_notifications(
    role: str = None,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    return StandardResponse(success=True, message="OK", data=erp.get_notifications(role_prefix=role))


@router.post("/notifications", response_model=StandardResponse)
async def create_notification(
    body: NotificationCreate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    erp.create_notification(body.model_dump())
    return StandardResponse(success=True, message="Notification created", data=None)


@router.delete("/notifications/{notif_id}", response_model=StandardResponse)
async def delete_notification(
    notif_id: str,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    erp.delete_notification(notif_id)
    return StandardResponse(success=True, message="Notification deleted", data=None)


# --- Activities ---

@router.get("/activities", response_model=StandardResponse)
async def list_activities(
    limit: int = 50,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    return StandardResponse(success=True, message="OK", data=erp.get_activities(limit))


@router.post("/activities", response_model=StandardResponse)
async def create_activity(
    body: ActivityCreate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    erp.create_activity(body.model_dump())
    return StandardResponse(success=True, message="Activity recorded", data=None)


# --- Admin Settings ---

@router.get("/admin-settings", response_model=StandardResponse)
async def get_admin_settings(
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_admin)
):
    return StandardResponse(success=True, message="OK", data=erp.get_admin_settings())


@router.put("/admin-settings", response_model=StandardResponse)
async def update_admin_settings(
    body: AdminSettingsUpdate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_admin)
):
    erp.update_admin_settings(body.threshold, body.frequency, body.retention)
    return StandardResponse(success=True, message="Settings updated", data=None)


# --- Calendar Events ---

@router.get("/calendar-events", response_model=StandardResponse)
async def list_calendar_events(
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(get_current_user)
):
    return StandardResponse(success=True, message="OK", data=erp.get_calendar_events())


@router.post("/calendar-events", response_model=StandardResponse)
async def create_calendar_event(
    body: CalendarEventCreate,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    erp.create_calendar_event(body.model_dump())
    return StandardResponse(success=True, message="Event created", data=None)


# --- Bids ---

@router.get("/bids", response_model=StandardResponse)
async def list_user_bids(
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    user_id = current_user.get("id")
    bids = erp.get_erp_bids(user_id)
    return StandardResponse(success=True, message="Bids fetched successfully", data=bids)


@router.post("/bids", response_model=StandardResponse)
async def create_user_bid(
    body: ErpBidCreatePayload,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    import uuid
    trace_id = f"BID_TRACE_{uuid.uuid4().hex[:8].upper()}"
    user_id = current_user.get("id")
    logger.info(f"[{trace_id}] Selected Tender ID: {body.tender_id}")
    logger.info(f"[{trace_id}] Form Values: stage={body.stage}, match_score={body.match_score}")
    logger.info(f"[{trace_id}] Frontend Request Payload: {body.model_dump()}")
    logger.info(f"[{trace_id}] API Endpoint: POST /api/erp/bids")
    logger.info(f"[{trace_id}] Backend Received Payload: user_id={user_id}, tender_id={body.tender_id}")

    try:
        bid = erp.create_erp_bid(
            user_id=user_id,
            tender_id=body.tender_id,
            stage=body.stage,
            match_score=body.match_score
        )
        logger.info(f"[{trace_id}] Database Record Created: {bid['id']}")
        logger.info(f"[{trace_id}] Created Bid ID: {bid['id']}")
        logger.info(f"[{trace_id}] Backend Response: {bid}")
        return StandardResponse(success=True, message="Bid created successfully", data=bid)
    except KeyError as e:
        logger.warning(f"[{trace_id}] Duplicate bid creation attempted: {e}")
        raise HTTPException(status_code=409, detail=str(e))
    except ValueError as e:
        logger.warning(f"[{trace_id}] Invalid tender or payload: {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"[{trace_id}] Creation failure: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to create bid: {str(e)}")


@router.put("/bids/{bid_id}/stage", response_model=StandardResponse)
async def update_user_bid_stage(
    bid_id: str,
    body: ErpBidStageUpdatePayload,
    erp: ERPRepository = Depends(get_erp_repository),
    current_user: dict = Depends(require_client_or_admin)
):
    user_id = current_user.get("id")
    try:
        updated_bid = erp.update_erp_bid_stage(bid_id, user_id, body.stage)
        return StandardResponse(success=True, message="Bid stage updated", data=updated_bid)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update stage: {str(e)}")


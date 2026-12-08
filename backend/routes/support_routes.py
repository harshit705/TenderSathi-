"""
support_routes.py — FastAPI routes for Support Ticket persistent operations.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from typing import Optional
import random
from datetime import datetime

from schemas.support_schema import TicketCreate, TicketReply
from schemas.tender_schema import StandardResponse
from database.db_manager import DBManager
from functools import lru_cache

router = APIRouter(prefix="/support", tags=["Support & Assistance"])

@lru_cache(maxsize=1)
def get_db() -> DBManager:
    return DBManager()

@router.get("/tickets", response_model=StandardResponse)
async def get_tickets(
    username: Optional[str] = Query(None, description="Filter tickets by client username"),
    db: DBManager = Depends(get_db)
):
    """Retrieves support tickets from the database."""
    try:
        param_char = "%s"
        query = "SELECT ticket_id, client_username, subject, category, description, status, created_date, reply FROM support_tickets"
        params = []
        
        if username:
            query += f" WHERE client_username = {param_char}"
            params.append(username)
            
        query += " ORDER BY last_updated DESC"
        
        tickets_list = []
        with db._connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, params)
            rows = cursor.fetchall()
            for row in rows:
                tickets_list.append({
                    "ticket_id": row[0],
                    "client_username": row[1],
                    "subject": row[2],
                    "category": row[3],
                    "description": row[4],
                    "status": row[5],
                    "created_date": row[6],
                    "reply": row[7]
                })
                
        return StandardResponse(
            success=True,
            message="Support tickets loaded successfully.",
            data=tickets_list
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database query error: {str(e)}")


@router.post("/tickets", response_model=StandardResponse)
async def create_ticket(
    payload: TicketCreate,
    db: DBManager = Depends(get_db)
):
    """Creates a new support ticket."""
    try:
        param_char = "%s"
        ticket_id = f"TS-{random.randint(1000, 9999)}"
        created_date = datetime.now().strftime("%B %d, %Y")
        
        insert_query = f"""
        INSERT INTO support_tickets (ticket_id, client_username, subject, category, description, status, created_date, reply)
        VALUES ({param_char}, {param_char}, {param_char}, {param_char}, {param_char}, 'Open', {param_char}, NULL)
        """
        
        with db._connection() as conn:
            cursor = conn.cursor()
            cursor.execute(insert_query, [
                ticket_id,
                payload.client_username,
                payload.subject,
                payload.category,
                payload.description,
                created_date
            ])
            
        return StandardResponse(
            success=True,
            message="Support ticket logged successfully.",
            data={
                "ticket_id": ticket_id,
                "client_username": payload.client_username,
                "subject": payload.subject,
                "category": payload.category,
                "description": payload.description,
                "status": "Open",
                "created_date": created_date
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database insert error: {str(e)}")


@router.post("/tickets/{ticket_id}/reply", response_model=StandardResponse)
async def reply_to_ticket(
    ticket_id: str,
    payload: TicketReply,
    db: DBManager = Depends(get_db)
):
    """Submits a reply from admin/analyst and updates the status of a ticket."""
    try:
        param_char = "%s"
        
        # Verify ticket exists
        check_query = f"SELECT ticket_id FROM support_tickets WHERE ticket_id = {param_char}"
        update_query = f"""
        UPDATE support_tickets
        SET reply = {param_char}, status = {param_char}, last_updated = CURRENT_TIMESTAMP
        WHERE ticket_id = {param_char}
        """
        
        with db._connection() as conn:
            cursor = conn.cursor()
            cursor.execute(check_query, [ticket_id])
            if not cursor.fetchone():
                raise HTTPException(status_code=404, detail="Ticket not found.")
                
            cursor.execute(update_query, [payload.reply, payload.status, ticket_id])
            
        return StandardResponse(
            success=True,
            message="Support ticket response logged.",
            data={"ticket_id": ticket_id, "reply": payload.reply, "status": payload.status}
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database update error: {str(e)}")

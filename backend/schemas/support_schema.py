"""
support_schema.py — Pydantic schemas for Support Ticket requests and responses.
"""
from pydantic import BaseModel, Field
from typing import Optional

class TicketCreate(BaseModel):
    client_username: str = Field(..., description="Username of the client logging the ticket")
    subject: str = Field(..., description="Subject of the support ticket")
    category: str = Field(..., description="Category: Billing, Compliance, Technical, General")
    description: str = Field(..., description="Detailed description of the issue")

class TicketReply(BaseModel):
    reply: str = Field(..., description="Reply message from Admin/Analyst")
    status: str = Field("Resolved", description="Updated status: Open, Under Review, Resolved")

class TicketResponse(BaseModel):
    ticket_id: str
    client_username: str
    subject: str
    category: str
    description: str
    status: str
    created_date: str
    reply: Optional[str] = None

    class Config:
        from_attributes = True

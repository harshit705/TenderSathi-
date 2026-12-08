"""
Schemas for the TenderSathi AI assistant API.
"""
import re
from enum import Enum
from typing import List

from pydantic import BaseModel, Field, field_validator


class ScopeClassification(str, Enum):
    IN_SCOPE = "in_scope"
    OUT_OF_SCOPE = "out_of_scope"
    MIXED = "mixed"


class ChatMessage(BaseModel):
    sender: str = Field(..., pattern="^(user|assistant|ai)$")
    text: str = Field(..., min_length=1, max_length=4000)

    @field_validator("text")
    @classmethod
    def validate_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message text cannot be empty.")
        if "<script" in cleaned.lower():
            raise ValueError("HTML script content is not allowed.")
        return cleaned


class ChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(..., min_length=1, max_length=40)


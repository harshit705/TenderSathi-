"""
models.py — Pydantic model for Tender data, featuring pre-cleaning, validation,
and category detection.
"""
from pydantic import BaseModel, Field, model_validator
from typing import Optional
from datetime import date, datetime
import logging
import re

from utils.text_cleaner import clean_text
from utils.url_helper import normalize_url, is_legitimate_doc_url, sanitize_pdf_links

logger = logging.getLogger("TenderSystem.Models")


class TenderData(BaseModel):
    model_config = {
        "extra": "allow"
    }
    
    tender_id: str = Field(..., description="Unique Tender ID")
    state: str = Field(..., description="State Name")
    department: str = Field(..., description="Department/Organisation Name")
    title: str = Field(..., description="Tender Title")
    publish_date: date = Field(..., description="Published Date")
    closing_date: date = Field(..., description="Closing Date")
    opening_date: Optional[date] = Field(None, description="Bid opening date")
    tender_value: Optional[float] = Field(None, description="Tender Value in INR")
    emd: Optional[str] = Field(None, description="EMD amount or details")
    status: Optional[str] = Field(None, description="Status of the tender")
    location: Optional[str] = Field(None, description="Location of the tender")
    pdf_link: Optional[str] = Field(None, description="PDF/document download links")
    details_link: Optional[str] = Field(None, description="Tender details page link")
    source_website: str = Field(..., description="Source Website URL")
    scraped_at: str = Field(..., description="Scraping timestamp")
    tender_category: str = Field("Others", description="Automatically detected category")
    work_description: Optional[str] = Field(None, description="Full work scope from detail page")
    eligibility: Optional[str] = Field(None, description="Eligibility criteria from detail page")
    contract_type: Optional[str] = Field(None, description="Contract type from detail page")
    tender_type: Optional[str] = Field(None, description="Tender Type")
    product_category: Optional[str] = Field(None, description="Product Category")
    tender_fee: Optional[str] = Field(None, description="Tender Fee")
    emd_percentage: Optional[str] = Field(None, description="EMD Percentage")
    bid_validity_days: Optional[str] = Field(None, description="Bid Validity in Days")
    period_of_work_days: Optional[str] = Field(None, description="Period of Work in Days")
    pincode: Optional[str] = Field(None, description="Pincode")
    fingerprint: Optional[str] = Field(None, description="MD5 deduplication fingerprint")

    @model_validator(mode="after")
    def check_dates_and_data(self) -> "TenderData":
        # Validate dates
        if self.closing_date < self.publish_date:
            raise ValueError(
                f"Closing date ({self.closing_date}) cannot be before published date ({self.publish_date})"
            )
        return self

    @classmethod
    def parse_and_validate(cls, data: dict) -> Optional["TenderData"]:
        """
        Cleans data and instantiates the Pydantic model.
        Returns None on validation errors instead of raising to allow graceful skipping.
        """
        try:
            # 1. Clean Text fields
            t_id = clean_text(data.get("tender_id"))
            state = clean_text(data.get("state"))
            dept = clean_text(data.get("organisation") or data.get("department"))
            title = clean_text(data.get("title"))
            emd = clean_text(data.get("emd"))
            status = clean_text(data.get("status"))
            location = clean_text(data.get("location"))
            work_description = clean_text(data.get("work_description"))
            eligibility = clean_text(data.get("eligibility"))
            contract_type = clean_text(data.get("contract_type"))
            tender_type = clean_text(data.get("tender_type"))
            product_category = clean_text(data.get("product_category"))
            tender_fee = clean_text(data.get("tender_fee"))
            emd_percentage = clean_text(data.get("emd_percentage"))
            bid_validity_days = clean_text(data.get("bid_validity_days"))
            period_of_work_days = clean_text(data.get("period_of_work_days"))
            pincode = clean_text(data.get("pincode"))

            # Handle dates safely
            pub_date = data.get("publish_date")
            close_date = data.get("closing_date")
            open_date = data.get("opening_date")

            # Parse tender_value
            from utils.currency_formatter import parse_tender_value
            tender_value = parse_tender_value(data.get("value") or data.get("tender_value"))

            # 2. Normalize URLs
            source = str(data.get("source_website") or "")
            details = normalize_url(data.get("link") or data.get("details_link"), source)
            
            # Clean and normalize pdf links (documents only, not portal navigation)
            raw_pdf = data.get("pdf_link")
            if raw_pdf and raw_pdf != "N/A":
                pdf_parts = []
                for p in str(raw_pdf).replace(";", ",").split(","):
                    p = p.strip()
                    if not p:
                        continue
                    resolved = normalize_url(p, source)
                    if is_legitimate_doc_url(resolved):
                        if resolved not in pdf_parts:
                            pdf_parts.append(resolved)
                pdf_link = "; ".join(pdf_parts) if pdf_parts else "N/A"
            else:
                pdf_link = "N/A"
            pdf_link = sanitize_pdf_links(pdf_link, source)

            # 3. Add Scraped Timestamp
            scraped_at = data.get("scraped_at") or datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            # 4. Tender Category Detection
            category = "Others"
            title_lower = title.lower()
            if re.search(r'\b(supply|purchase|procure|equipment|material|item|furniture)\b', title_lower):
                category = "Goods"
            elif re.search(r'\b(consult|hire|manpower|service|maintenance|cleaning|security|audit|installation)\b', title_lower):
                category = "Services"
            elif re.search(r'\b(construction|works|civil|road|building|repair|renovation|pipeline|masonry|shed)\b', title_lower):
                category = "Works"

            cleaned_dict = {
                "tender_id": t_id,
                "state": state,
                "department": dept,
                "title": title,
                "publish_date": pub_date,
                "closing_date": close_date,
                "opening_date": open_date,
                "tender_value": tender_value,
                "emd": emd,
                "status": status,
                "location": location,
                "pdf_link": pdf_link,
                "details_link": details,
                "source_website": source,
                "scraped_at": scraped_at,
                "tender_category": category,
                "work_description": work_description or None,
                "eligibility": eligibility or None,
                "contract_type": contract_type or None,
                "tender_type": tender_type or None,
                "product_category": product_category or None,
                "tender_fee": tender_fee or None,
                "emd_percentage": emd_percentage or None,
                "bid_validity_days": bid_validity_days or None,
                "period_of_work_days": period_of_work_days or None,
                "pincode": pincode or None,
            }

            return cls(**cleaned_dict)

        except Exception as e:
            logger.error(f"Validation failed for Tender ID {data.get('tender_id', 'UNKNOWN_ID')}: {e}")
            return None

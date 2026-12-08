"""
date_helper.py — Centralized robust date parsing utilities for the scraping system.
Detects and standardizes dates across various formats into standard datetime.date.
"""
import logging
import re
from datetime import datetime, date
from typing import Optional

logger = logging.getLogger("TenderSystem.Utils.DateHelper")

def parse_date_robustly(raw: str) -> Optional[date]:
    """
    Tries multiple standard Indian and global date formats to parse string dates.
    Returns datetime.date or None if unparseable.
    """
    if not raw or not isinstance(raw, str):
        return None
        
    raw = raw.strip()
    if raw.lower() in ("n/a", "none", "null", ""):
        return None

    # Standardize spaces and clean input
    raw_clean = " ".join(raw.split())

    # Formats to try
    formats = [
        "%d-%b-%Y %I:%M %p", # e.g. 13-May-2026 04:06 PM
        "%d-%b-%Y %H:%M:%S",
        "%d-%b-%Y %H:%M",
        "%d-%b-%Y",          # e.g. 13-May-2026
        "%d-%m-%Y %I:%M %p",
        "%d-%m-%Y %H:%M:%S",
        "%d-%m-%Y %H:%M",
        "%d-%m-%Y",          # e.g. 13-05-2026
        "%d/%m/%Y %I:%M %p",
        "%d/%m/%Y %H:%M:%S",
        "%d/%m/%Y %H:%M",
        "%d/%m/%Y",          # e.g. 13/05/2026
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%d",          # e.g. 2026-05-13
        "%Y/%m/%d %H:%M:%S",
        "%Y/%m/%d %H:%M",
        "%Y/%m/%d",          # e.g. 2026/05/13
        "%d-%B-%Y",          # e.g. 13-May-2026 (full month)
        "%d/%B/%Y",
    ]

    for fmt in formats:
        try:
            return datetime.strptime(raw_clean, fmt).date()
        except ValueError:
            continue

    # Regex search for fallback extraction (e.g. "Closing Date: 13-May-2026")
    patterns = [
        (r'(\d{2}-[a-zA-Z]{3}-\d{4})', '%d-%b-%Y'),
        (r'(\d{2}-\d{2}-\d{4})', '%d-%m-%Y'),
        (r'(\d{2}/\d{2}/\d{4})', '%d/%m/%Y'),
        (r'(\d{4}-\d{2}-\d{2})', '%Y-%m-%d'),
        (r'(\d{4}/\d{2}/\d{2})', '%Y/%m/%d'),
    ]

    for pattern, fmt in patterns:
        match = re.search(pattern, raw_clean)
        if match:
            try:
                return datetime.strptime(match.group(1), fmt).date()
            except ValueError:
                continue

    logger.warning(f"Could not parse date string: '{raw}'")
    return None

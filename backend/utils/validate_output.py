"""
validate_output.py — Verify the structure, encoding, and hyperlinks in the final CSV.
"""
import re
import pandas as pd
from pathlib import Path
import logging

logger = logging.getLogger("TenderSystem.ValidationUtility")


def validate_exported_csv(csv_path: str) -> bool:
    """
    Validates CSV layout, duplicates, absolute URLs, and date formats.
    """
    path = Path(csv_path)
    if not path.exists():
        logger.error(f"Validation failed: File {csv_path} does not exist.")
        return False

    try:
        df = pd.read_csv(path)
    except Exception as e:
        logger.error(f"Validation failed: Could not read CSV {csv_path}: {e}")
        return False

    logger.info(f"Starting post-scrape validation on {path.name} ({len(df)} rows)...")
    is_valid = True

    # 1. Column layout check
    expected_columns = [
        "tender_id",
        "state",
        "department",
        "title",
        "publish_date",
        "closing_date",
        "opening_date",
        "value",
        "emd",
        "status",
        "location",
        "pdf_link",
        "details",
    ]
    
    actual_columns = list(df.columns)
    if actual_columns != expected_columns:
        logger.error(f"Columns mismatch!\nExpected: {expected_columns}\nActual: {actual_columns}")
        is_valid = False
    else:
        logger.info("Schema columns match exactly and are in correct order.")

    # 2. Check duplicate tender_ids
    duplicates = df[df.duplicated(subset=["tender_id"], keep=False)]
    if not duplicates.empty:
        logger.error(f"Duplicate tender_ids found! {len(duplicates['tender_id'].unique())} unique duplicates.")
        is_valid = False
    else:
        logger.info("Deduplication verification passed. All tender_ids are unique.")

    # 3. Check absolute URLs in details & pdf_link
    url_pattern = re.compile(r"^https?://", re.IGNORECASE)
    
    invalid_details = []
    for idx, row in df.iterrows():
        raw_val = row["details"]
        if pd.isna(raw_val):
            continue
        url = str(raw_val).strip()
        if url.lower() in ("n/a", "nan", ""):
            continue
        if not url_pattern.match(url):
            invalid_details.append((idx + 2, row["tender_id"], url))
            
    if invalid_details:
        logger.error(f"Found {len(invalid_details)} malformed details URL(s). Examples:")
        for line, tid, val in invalid_details[:5]:
            logger.error(f"  Line {line} (ID {tid}): '{val}' is not absolute.")
        is_valid = False
    else:
        logger.info("All details links are absolute URLs.")

    # Check pdf_link
    invalid_pdfs = []
    for idx, row in df.iterrows():
        raw_val = row["pdf_link"]
        if pd.isna(raw_val):
            continue
        links_str = str(raw_val).strip()
        if links_str.lower() in ("n/a", "nan", ""):
            continue
        for link in [l.strip() for l in re.split(r"[,;]", links_str)]:
            if link.lower() in ("n/a", "nan", ""):
                continue
            if not url_pattern.match(link):
                invalid_pdfs.append((idx + 2, row["tender_id"], link))
                    
    if invalid_pdfs:
        logger.error(f"Found {len(invalid_pdfs)} malformed pdf_link URL(s). Examples:")
        for line, tid, val in invalid_pdfs[:5]:
            logger.error(f"  Line {line} (ID {tid}): '{val}' is not absolute.")
        is_valid = False
    else:
        logger.info("All document (pdf_link) links are absolute URLs.")

    # 4. Check date formatting (YYYY-MM-DD)
    date_pattern = re.compile(r"^\d{4}-\d{2}-\d{2}$")
    invalid_dates = []
    
    for idx, row in df.iterrows():
        for date_col in ["publish_date", "closing_date", "opening_date"]:
            raw_val = row[date_col]
            if pd.isna(raw_val):
                continue
            val = str(raw_val).strip()
            if val.lower() in ("n/a", "nan", ""):
                continue
            if not date_pattern.match(val):
                invalid_dates.append((idx + 2, row["tender_id"], date_col, val))
                
    if invalid_dates:
        logger.error(f"Found {len(invalid_dates)} malformed date formats. Examples:")
        for line, tid, col, val in invalid_dates[:5]:
            logger.error(f"  Line {line} (ID {tid}): {col} has invalid format '{val}' (should be YYYY-MM-DD).")
        is_valid = False
    else:
        logger.info("All dates conform to standard YYYY-MM-DD format.")

    if is_valid:
        logger.info(f"CSV validation SUCCESS for {path.name}.")
    else:
        logger.error(f"CSV validation FAILURE for {path.name}.")

    return is_valid

"""
currency_formatter.py — Utilities for parsing currency strings and formatting numbers
using the Indian numbering system (Lakh/Crore comma placement).
"""
import re
from typing import Optional, Union


def parse_tender_value(raw: Optional[Union[str, float, int]]) -> Optional[float]:
    """
    Parses money values safely. Handles:
      - commas (e.g. '10,00,000')
      - currency symbols (e.g. '₹')
      - text units like 'Lakh', 'Lakhs', 'Crore', 'Crores' (e.g. '1.5 Lakh')
    """
    if raw is None:
        return None
        
    if isinstance(raw, (int, float)):
        return float(raw)

    cleaned = str(raw).strip().lower()
    
    if cleaned == "" or cleaned in ["n/a", "null", "none", "empty"]:
        return None

    # Remove commas, spaces, and currency symbols
    cleaned = cleaned.replace(",", "")
    cleaned = re.sub(r"[₹\s]", "", cleaned)

    # Detect Lakh / Crore multipliers
    multiplier = 1.0
    if any(x in cleaned for x in ["lakh", "lac", "lacs"]):
        multiplier = 100000.0
        cleaned = re.sub(r"lakhs?|lacs?", "", cleaned)
    elif re.search(r"\d\s*l\b", cleaned):
        # Standalone 'l' suffix, e.g. '13.00 L'
        multiplier = 100000.0
        cleaned = re.sub(r"\bl\b", "", cleaned)
    elif any(x in cleaned for x in ["crore", "cr"]):
        multiplier = 10000000.0
        cleaned = re.sub(r"crores?|cr", "", cleaned)

    # Extract the first decimal/numeric match
    match = re.search(r"(\d+(?:\.\d+)?)", cleaned)
    if match:
        try:
            return float(match.group(1)) * multiplier
        except ValueError:
            return None

    return None


def format_indian_currency(amount: Optional[Union[float, int, str]]) -> str:
    """
    Formats numeric value into the Indian standard numbering comma layout.
    Example:
      1000000 -> 10,00,000
      123456.78 -> 1,23,456.78
    """
    if amount is None or amount == "" or str(amount).strip().lower() in ["n/a", "none", "nan"]:
        return "N/A"
    try:
        if float(amount) != float(amount):  # NaN check
            return "N/A"
    except (TypeError, ValueError):
        pass

    try:
        # Resolve to clean float first
        val = float(str(amount).replace(",", "").strip())
        
        # If it represents an integer, format without decimals
        if val.is_integer():
            s = str(int(val))
            decimal_part = ""
        else:
            s = f"{val:.2f}"
            s, dec = s.split(".")
            decimal_part = f".{dec}"

        if len(s) <= 3:
            return s + decimal_part

        last_three = s[-3:]
        remaining = s[:-3]

        groups = []
        while remaining:
            groups.append(remaining[-2:])
            remaining = remaining[:-2]

        groups.reverse()
        formatted = ",".join(groups) + "," + last_three
        return formatted + decimal_part
    except Exception:
        return str(amount)

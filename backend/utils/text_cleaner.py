"""
text_cleaner.py — Robust text cleaning using ftfy, unicode normalization,
HTML entity decoding, control character removal, and whitespace trimming.
"""
import html
import re
import unicodedata
from typing import Optional
import ftfy


def clean_text(text: Optional[str]) -> str:
    """
    Applies comprehensive text cleaning to recover corrupted UTF-8 strings
    and formatting, ensuring proper rendering of mixed English/Hindi strings.
    """
    if not text:
        return "N/A"

    # 1. Convert to string
    text = str(text)

    # 2. Use ftfy to repair broken text/mojibake (e.g. â, Â symbols)
    try:
        text = ftfy.fix_text(text)
    except Exception:
        pass

    # 3. Decode HTML entities (e.g., &amp;, &quot;)
    text = html.unescape(text)

    # 4. Normalize Unicode representation (NFKC decomposes and recomposes logically)
    text = unicodedata.normalize("NFKC", text)

    # 5. Clean common formatting artifacts & specific garbage patterns
    text = text.replace("«", "").replace("»", "")
    text = text.replace("Â", "").replace("â", "")
    text = text.replace("\xa0", " ").replace("\u200b", "")

    # 6. Remove hidden and control characters (ASCII 0-31 except tab/newline, and 127-159)
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]", "", text)

    # 7. Normalize whitespaces (replace multiple spaces, tabs, and newlines with a single space)
    text = re.sub(r"\s+", " ", text)

    # 8. Final trim
    return text.strip() or "N/A"

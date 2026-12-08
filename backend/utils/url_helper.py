"""
url_helper.py — Normalization and validation helper for URLs in Tender pipeline.
Fixes malformed links like https://e|https://... and double prefixes.
"""
import re
import html
from urllib.parse import urljoin, urlparse


# Pattern to match basic absolute URLs
URL_PATTERN = re.compile(r"^https?://[^\s/$.?#].[^\s]*$", re.IGNORECASE)

# Standard administrative/navigation GePNIC page names that should not be treated as document links
EXCLUDED_PAGES = {
    "FrontEndLatestActiveTenders",
    "FrontEndListTendersbyDate",
    "FrontEndLatestActiveCorrigendums",
    "ResultOfTenders",
    "FrontEndTendersByLocation",
    "FrontEndTendersByOrganisation",
    "FrontEndTendersByClassification",
    "WebAnnouncements",
    "FrontEndAdvancedSearch",
    "FrontEndTendersByValue",
    "FrontEndCooperativeTenders",
    "FrontEndTendersByProductCategory",
    "FrontEndArchiveTenders",
    "TenderStatus",
}

# CPPP (eprocure.gov.in/cppp) navigation paths that are never document links.
# These appear in the CPPP site nav bar and get picked up when the detail page
# is inaccessible (captcha) and only the navigation HTML is available.
CPPP_NAV_PATHS = {
    "/cppp",
    "/cppp/",
    "/cppp/latestactivetendersnew",
    "/cppp/latestactivecorrigendumsnew",
    "/cppp/resultoftendersnew",
    "/cppp/gemtender",
    "/cppp/globaltenders",
    "/cppp/highvaluetenders",
    "/cppp/searchbyproduct",
    "/cppp/tendersclosingbydays/bytoday",
    "/cppp/tendersearch",
    "/cppp/cancelledtenders",
    "/cppp/standard_biddingdocs",
    "/cppp/aboutus",
    "/cppp/mission",
    "/cppp/tendersfullview",    # captcha-protected; never a doc link
    "/cppp/instruction_display",
    "/cppp/grievanceentryform",
    "/cppp/debarmentlistsearch",
    "/cppp/debarredbidderlist",
    "/cppp/revocationdebarment",
}


def normalize_url(url: str, base_url: str) -> str:
    """
    Cleans, fixes, and resolves URLs.
    Handles relative paths, duplicate prefixes, and pipe anomalies like "https://e|https://..."
    """
    if not url:
        return "N/A"

    # Convert to string and strip
    url = str(url).strip()
    
    # 1. Unescape HTML entities
    url = html.unescape(url)

    # 2. Fix pipe anomaly e.g. "https://e|https://eproc.rajasthan.gov.in"
    if "|" in url:
        parts = url.split("|")
        # Find the portion that contains a valid http/https string
        for part in reversed(parts):
            part = part.strip()
            if part.lower().startswith("http") or "://" in part:
                url = part
                break

    # 3. Fix double prefix e.g. "https://eproc.rajasthan.gov.inhttps://eproc.rajasthan.gov.in/..."
    # Or "https://eproc.rajasthan.gov.in/nicgep/apphttps://eproc.rajasthan.gov.in/..."
    matches = list(re.finditer(r"https?://", url, re.IGNORECASE))
    if len(matches) > 1:
        # Keep only the last absolute URL block
        url = url[matches[-1].start() :]

    # 4. Resolve relative URL
    try:
        resolved = urljoin(base_url, url)
    except Exception:
        resolved = url

    # 5. Clean up minor characters & spaces
    resolved = resolved.replace(" ", "%20").replace('"', "").replace("'", "")
    
    return resolved


def is_valid_url(url: str) -> bool:
    """
    Validates if a URL is absolute, well-formed, and active.
    """
    if not url or url == "N/A":
        return False
    
    # Check if matches absolute HTTP/S scheme
    if not URL_PATTERN.match(url):
        return False
        
    try:
        parsed = urlparse(url)
        return bool(parsed.scheme and parsed.netloc)
    except Exception:
        return False


def is_legitimate_doc_url(url: str, link_text: str = "") -> bool:
    """
    Checks if a URL is a legitimate downloadable document (PDF, ZIP, XLS, etc.)
    and NOT an administrative/navigation landing page or tender listing redirect.
    """
    if not url or url == "N/A":
        return False

    url_lower = url.lower()
    text_lower = link_text.lower()

    # 0. Reject known CPPP navigation paths (these appear when detail page is captcha-protected)
    try:
        from urllib.parse import urlparse
        parsed_path = urlparse(url_lower).path.rstrip("/")
        for nav_path in CPPP_NAV_PATHS:
            if parsed_path == nav_path.rstrip("/") or parsed_path.startswith(nav_path.rstrip("/") + "/"):
                # Allow if it ends in a real file extension (e.g. /cppp/something.pdf)
                if not any(parsed_path.endswith(ext) for ext in [".pdf", ".zip", ".doc", ".docx", ".xls", ".xlsx"]):
                    return False
    except Exception:
        pass

    # 1. Reject portal navigation / listing pages (never treat as documents)
    if "service=page" in url_lower:
        # Allow only if it is a known document page / handler
        if not any(comp in url_lower for comp in (
            "$download", "downloadlink", "tenderdoc", "viewtender", "getnit",
            "directdownload", "downloadservlet", "tenderdocuments", "filedownload",
            "blobdownload", "documentdownload", "frontendlatesttenderdocuments",
        )):
            return False
    for page in EXCLUDED_PAGES:
        if f"page={page}" in url or f"page={page.lower()}" in url_lower:
            return False
    if "page=frontendlisttendersbydate" in url_lower:
        return False
    if "tendersfullview" in url_lower or "latestactivetenders" in url_lower:
        return False

    # 2. Known file extensions — but first exclude CPPP static admin PDFs (STQC certs etc.)
    # These are site-wide footer links, not tender-specific documents.
    CPPP_STATIC_ADMIN_PATHS = (
        "/cppp/sites/default/files/eproc/certificate/",
        "/cppp/sites/default/files/images/",
        "/cppp/sites/all/libraries/",
        "/cppp/sites/all/themes/",
    )
    if any(admin_path in url_lower for admin_path in CPPP_STATIC_ADMIN_PATHS):
        return False

    if any(url_lower.endswith(ext) for ext in [".pdf", ".zip", ".doc", ".docx", ".xls", ".xlsx"]):
        return True
    if any(ext in url_lower for ext in [".pdf?", ".zip?", ".doc?", ".docx?", ".xls?", ".xlsx?"]):
        return True

    # 3. GePNIC / CPPP document download handlers only
    doc_components = (
        "$download", "downloadlink", "tenderdoc", "viewtender", "getnit",
        "directdownload", "downloadservlet", "tenderdocuments", "filedownload",
        "blobdownload", "documentdownload", "frontendlatesttenderdocuments",
        "component=%24directlink", "component=docdownload", "component=docdownoad",
        "page=frontendtenderdetails", "frontendtenderdetails",
        "methodname=openattachment",  # Chhattisgarh CHIPS doc.action handler
    )
    if any(comp in url_lower for comp in doc_components):
        return True

    # 4. Link text hints for attachments (do not match portal menu URLs by substring)
    if any(kw in text_lower for kw in [
        "download", "tender document", "tenderdoc", "nit pdf", "boq", "view document",
        "pdf", "doc", "xls", "zip", "file", "document", "attachment", "corrigendum",
    ]):
        return True
    if "corrigendum" in text_lower and any(
        token in url_lower for token in ("download", ".pdf", ".zip", "getnit", "tenderdoc")
    ):
        return True

    return False


def sanitize_pdf_links(raw_links: str, base_url: str = "") -> str:
    """
    Keeps only real document URLs from a comma/semicolon-separated list.
    Uses '; ' as separator so Excel CSV import does not split one cell into many columns.
    """
    if not raw_links or str(raw_links).strip().lower() in ("n/a", "nan", ""):
        return "N/A"

    kept = []
    for part in re.split(r"[,;]", str(raw_links)):
        part = part.strip()
        if not part:
            continue
        resolved = normalize_url(part, base_url) if base_url else part
        if is_legitimate_doc_url(resolved):
            if resolved not in kept:
                kept.append(resolved)

    return "; ".join(kept) if kept else "N/A"

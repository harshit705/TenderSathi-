"""
detail_extractor.py — Shared tender detail-page scraper for dynamic and static elements.
Optimized with an ultra-fast HTTP requests hybrid pipeline with Playwright fallback.
"""
import re
import requests
from bs4 import BeautifulSoup
from typing import Optional, Dict, List
import logging
import time

from utils.text_cleaner import clean_text
from utils.url_helper import normalize_url, is_legitimate_doc_url
from utils.currency_formatter import parse_tender_value

logger = logging.getLogger("TenderSystem.DetailExtractor")


def extract_field(soup: BeautifulSoup, keywords: List[str]) -> Optional[str]:
    """
    Search for a td containing any of the keywords, then find the corresponding
    value td (usually the next td sibling or the next td in DOM).
    """
    for td in soup.find_all("td"):
        if td.find("table") or td.find("td"):
            continue
            
        text = td.get_text(" ", strip=True)

        for keyword in keywords:
            if keyword.lower() in text.lower():
                next_td = td.find_next("td")
                
                while next_td and (next_td.find("table") or next_td.find("td")):
                    next_td = next_td.find_next("td")

                if next_td:
                    val = next_td.get_text(" ", strip=True)
                    if val and not any(kw.lower() in val.lower() for kw in keywords):
                        return val
    return None


def _url_from_javascript_href(href: str, base_url: str) -> Optional[str]:
    """Extract a real URL embedded in GePNIC javascript:popUp('...') / window.open handlers."""
    if not href or not href.lower().startswith("javascript:"):
        return None
    # popUp('path'), popUp("path"), window.open('path')
    for pattern in (
        r"popUp\s*\(\s*['\"]([^'\"]+)['\"]",
        r"window\.open\s*\(\s*['\"]([^'\"]+)['\"]",
        r"openPopUp\s*\(\s*['\"]([^'\"]+)['\"]",
    ):
        m = re.search(pattern, href, re.IGNORECASE)
        if m:
            return normalize_url(m.group(1), base_url)
    # Fallback: any http(s) URL inside the javascript string
    m = re.search(r"(https?://[^\s'\"]+)", href, re.IGNORECASE)
    if m:
        return normalize_url(m.group(1), base_url)
    # Relative path inside quotes
    m = re.search(r"['\"](/[^'\"]+)['\"]", href)
    if m:
        return normalize_url(m.group(1), base_url)
    return None


def _extract_doc_links(soup: BeautifulSoup, base_url: str) -> List[str]:
    """Finds and validates legitimate attachment download links on the page."""
    links = []
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        link_text = a.get_text(" ", strip=True)

        img = a.find("img")
        if img:
            alt = img.get("alt", "")
            src = img.get("src", "")
            link_text = f"{link_text} {alt} {src}".strip()

        if href.startswith("#") or "mailto:" in href.lower():
            continue

        resolved_url = None
        if href.lower().startswith("javascript:"):
            resolved_url = _url_from_javascript_href(href, base_url)
        elif "javascript:void" not in href.lower():
            resolved_url = normalize_url(href, base_url)

        if resolved_url and is_legitimate_doc_url(resolved_url, link_text):
            if resolved_url not in links:
                links.append(resolved_url)

    # GePNIC onclick attributes on non-anchor elements
    for el in soup.find_all(onclick=True):
        onclick = el.get("onclick", "")
        resolved = _url_from_javascript_href(f"javascript:{onclick}", base_url)
        
        # Check text and image descendants
        link_text = el.get_text(" ", strip=True)
        img = el.find("img")
        if img:
            alt = img.get("alt", "")
            src = img.get("src", "")
            link_text = f"{link_text} {alt} {src}".strip()

        if resolved and is_legitimate_doc_url(resolved, link_text):
            if resolved not in links:
                links.append(resolved)

    return list(set(links))[:10]  # Limit to 10 files per tender


# Sentinel strings that indicate a detail page is inaccessible (CAPTCHA / session wall)
_INACCESSIBLE_MARKERS = (
    "invalid url.please check",
    "invalid url. please check",
    "session in the client area has expired",
    "what code is in the image?",    # image CAPTCHA challenge
    "captcha_response",              # form field name present on CAPTCHA pages
)


def _is_inaccessible_page(html: str) -> bool:
    """Return True if the HTML is a CAPTCHA / session-error / invalid-url guard page."""
    lower = html.lower()
    return any(marker in lower for marker in _INACCESSIBLE_MARKERS)


def fetch_detail_fields(page, url: str, scraper_logger=None, requests_session: Optional[requests.Session] = None) -> Dict:
    """
    Visits the tender's detail page and extracts details.
    Uses the fast HTTP requests session if provided, falling back to Playwright if it fails.

    Returns an empty-fields dict if the page is protected by CAPTCHA or session guards
    (common on CPPP tendersfullview URLs) so we never process navigation HTML as tender data.
    """
    result = {
        "title": None,
        "department": None,
        "value": None,
        "emd": None,
        "status": None,
        "location": None,
        "doc_links": [],
        "opening_date": None,
        "work_description": None,
        "eligibility": None,
        "contract_type": None,
        "tender_type": None,
        "product_category": None,
        "tender_fee": None,
        "emd_percentage": None,
        "bid_validity_days": None,
        "period_of_work_days": None,
        "pincode": None,
    }

    html = None
    log = scraper_logger or logger

    # 1. Try raw requests (Ultra-fast hybrid mode)
    if requests_session:
        try:
            log.debug(f"HTTP GET (fast-mode) for details: {url}")
            response = requests_session.get(url, timeout=12)
            if response.status_code == 200:
                page_html = response.text
                if _is_inaccessible_page(page_html):
                    log.warning(f"Detail page is CAPTCHA/session-protected (HTTP). Skipping detail extraction for: {url}")
                    return result  # Return empty — do NOT fall through to Playwright for CPPP captcha
                html = page_html
                log.debug("HTTP GET detail fetch succeeded!")
            else:
                log.warning(f"HTTP GET failed (status {response.status_code}). Falling back to Playwright.")
        except Exception as e:
            log.warning(f"HTTP GET failed due to error: {e}. Falling back to Playwright.")

    # 2. Playwright fallback if raw requests didn't succeed
    if not html and page:
        max_attempts = 3
        for attempt in range(1, max_attempts + 1):
            start_time = time.time()
            try:
                log.debug(f"Playwright fallback navigation: Attempt {attempt}/{max_attempts} → {url}")
                page.goto(url, timeout=60000, wait_until="domcontentloaded")
                page.wait_for_timeout(1000)
                page_html = page.content()
                if _is_inaccessible_page(page_html):
                    log.warning(f"Detail page is CAPTCHA/session-protected (Playwright). Skipping detail extraction for: {url}")
                    html = page_html
                    break
                html = page_html
                break
            except Exception as e:
                elapsed = time.time() - start_time
                log.warning(
                    f"Portal: {result.get('state', 'Unknown')}\n"
                    f"Tender: {result.get('tender_id', 'Unknown')}\n"
                    f"Attempt: {attempt}/{max_attempts}\n"
                    f"URL: {url}\n"
                    f"Error: {e}\n"
                    f"Elapsed: {elapsed:.1f}s"
                )
                if attempt < max_attempts:
                    page.wait_for_timeout(3000)
                else:
                    log.error(f"Playwright fallback failed after {max_attempts} attempts for detail page {url}")
                    return result

    if not html:
        return result

    try:
        soup = BeautifulSoup(html, "html.parser")

        # Extract Title
        raw_title = extract_field(soup, ["Work / Item(s)", "Title of Work", "Tender Title", "Work Description", "Title"])
        if raw_title:
            result["title"] = clean_text(raw_title)

        # Extract Organisation Chain / Department
        org_chain = extract_field(soup, ["Organisation Chain"])
        dept = extract_field(soup, ["Department", "Organisation Name"])
        result["department"] = clean_text(org_chain or dept)

        # Extract Tender Value
        raw_value = extract_field(soup, ["Estimated Cost", "Estimated Value", "Tender Value in", "Tender Value", "Contract Value"])
        result["value"] = parse_tender_value(raw_value)

        # Extract EMD
        raw_emd = extract_field(soup, ["EMD Amount in", "EMD Amount", "Earnest Money", "Security Deposit", "EMD Fee"])
        if raw_emd:
            result["emd"] = clean_text(raw_emd)

        # Extract Statuses
        tender_status = extract_field(soup, ["Tenders Status", "Tender Status"])
        bid_sub_status = extract_field(soup, ["Bid Submission Status"])
        current_stage = extract_field(soup, ["Current Stage"])
        
        status_parts = []
        if tender_status:
            status_parts.append(f"Tender: {clean_text(tender_status)}")
        if bid_sub_status:
            status_parts.append(f"Bid: {clean_text(bid_sub_status)}")
        if current_stage:
            status_parts.append(f"Stage: {clean_text(current_stage)}")
            
        if status_parts:
            result["status"] = " | ".join(status_parts)

        # Extract Locations
        place_of_work = extract_field(soup, ["Place of Work", "Work Location", "Location"])
        city = extract_field(soup, ["City"])
        district = extract_field(soup, ["District"])
        state_field = extract_field(soup, ["State"])

        loc_parts = []
        if place_of_work:
            loc_parts.append(clean_text(place_of_work))
        if city:
            loc_parts.append(clean_text(city))
        if district:
            loc_parts.append(clean_text(district))
        if state_field:
            loc_parts.append(clean_text(state_field))

        if loc_parts:
            result["location"] = ", ".join(loc_parts)

        # Extract Document Links
        result["doc_links"] = _extract_doc_links(soup, url)

        # Popup window handling for document links (GePNIC view more details popup)
        if page and not result["doc_links"]:
            try:
                current_url = page.url
                if "FrontEndTenderDetails" not in current_url:
                    log.info(f"Navigating Playwright to detail page for popup extraction: {url}")
                    max_attempts = 3
                    for attempt in range(1, max_attempts + 1):
                        start_time = time.time()
                        try:
                            page.goto(url, timeout=60000, wait_until="domcontentloaded")
                            page.wait_for_timeout(1000)
                            break
                        except Exception as e:
                            elapsed = time.time() - start_time
                            log.warning(
                                f"Portal: {result.get('state', 'Unknown')}\n"
                                f"Tender: {result.get('tender_id', 'Unknown')}\n"
                                f"Attempt: {attempt}/{max_attempts}\n"
                                f"URL: {url}\n"
                                f"Error: {e}\n"
                                f"Elapsed: {elapsed:.1f}s"
                            )
                            if attempt < max_attempts:
                                page.wait_for_timeout(3000)
                            else:
                                raise
                
                # Look for 'View More Details' / 'Tender Documents' / 'NIT Document' links
                more_details_btn = page.locator("a:has-text('View More Details'), a:has-text('Tender Documents'), a:has-text('More Details')")
                if more_details_btn.count() > 0:
                    log.info("Found 'View More Details' link on detail page. Clicking to open popup...")
                    with page.context.expect_page() as popup_info:
                        more_details_btn.first.click(timeout=8000)
                    popup_page = popup_info.value
                    popup_page.wait_for_load_state("domcontentloaded", timeout=10000)
                    popup_html = popup_page.content()
                    popup_page.close()
                    
                    popup_soup = BeautifulSoup(popup_html, "html.parser")
                    popup_doc_links = _extract_doc_links(popup_soup, url)
                    if popup_doc_links:
                        result["doc_links"] = popup_doc_links
                        log.info(f"Extracted {len(popup_doc_links)} document links from details popup.")
            except Exception as popup_ex:
                log.info(f"Popup document extraction failed: {popup_ex}")

        # Extract Opening Date
        raw_opening = extract_field(soup, ["Bid Opening Date", "Opening Date"])
        if raw_opening:
            result["opening_date"] = clean_text(raw_opening)

        # Extended detail fields (persisted to DB for frontend dashboards)
        raw_work = extract_field(soup, [
            "Work Description", "Scope of Work", "Brief Description", "Name of Work"
        ])
        if raw_work:
            result["work_description"] = clean_text(raw_work)

        raw_elig = extract_field(soup, [
            "Eligibility Criteria", "Eligibility", "Pre-qualification", "Pre Qualification"
        ])
        if raw_elig:
            result["eligibility"] = clean_text(raw_elig)

        raw_contract = extract_field(soup, ["Contract Type", "Type of Contract", "Nature of Contract"])
        if raw_contract:
            result["contract_type"] = clean_text(raw_contract)

        # Extract newly added fields
        result["tender_type"] = clean_text(extract_field(soup, ["Tender Type"]))
        result["product_category"] = clean_text(extract_field(soup, ["Product Category"]))
        raw_fee = extract_field(soup, ["Total Fee in", "Tender Fee in"])
        result["tender_fee"] = clean_text(raw_fee)
        result["emd_percentage"] = clean_text(extract_field(soup, ["EMD Percentage"]))
        result["bid_validity_days"] = clean_text(extract_field(soup, ["Bid Validity"]))
        result["period_of_work_days"] = clean_text(extract_field(soup, ["Period Of Work"]))
        result["pincode"] = clean_text(extract_field(soup, ["Pincode", "Pin Code"]))

        # Use title as work_description fallback when dedicated field is absent
        if not result["work_description"] and result.get("title"):
            result["work_description"] = result["title"]

    except Exception as e:
        log.warning(f"Error parsing detail fields for {url}: {e}")

    return result

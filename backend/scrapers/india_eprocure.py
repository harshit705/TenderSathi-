from bs4 import BeautifulSoup
"""
india_eprocure.py - India Central eProcurement scraper.

Strategy:
- Uses the CPPP public paginated endpoint:
  https://eprocure.gov.in/cppp/latestactivetendersnew/cpppdata?page=N
- No captcha required.
- Paginates through pages until TARGET_RECORDS_INDIA_CENTRAL is reached.
"""
from typing import List, Optional
from datetime import datetime
from urllib.parse import urljoin
import re
import requests
import time
from playwright.sync_api import sync_playwright

from .base_scraper import BaseScraper
from models import TenderData
from config import (
    HEADLESS_BROWSER,
    MAX_PAGES,
    TARGET_RECORDS_INDIA_CENTRAL,
    FETCH_DETAIL_PAGES,
    DETAIL_FETCH_LIMIT,
    FORCE_RESCRAPE,
)
from .detail_extractor import fetch_detail_fields
from utils.date_helper import parse_date_robustly as _parse_date


CPPP_HOST = "https://eprocure.gov.in"
DATE_FMT = "%d-%b-%Y %I:%M %p"


def _split_tender_id(raw: str) -> str:
    """Extract the last token from CPPP ref/title/id field."""
    parts = raw.strip().split("/")
    return parts[-1].strip() if parts else raw.strip()


class IndiaCentralScraper(BaseScraper):

    CPPP_BASE = "https://eprocure.gov.in/cppp/latestactivetendersnew/cpppdata"
    CPPP_HOME = "https://eprocure.gov.in/cppp/latestactivetendersnew"

    def __init__(self):
        super().__init__(
            state_name="India Central",
            base_url="https://eprocure.gov.in/eprocure/app"
        )

    def _extract_ng_gepnic(self) -> Optional[List[TenderData]]:
        """Primary extractor via eprocure.gov.in NG-GePNIC JSON API (no CAPTCHA)."""
        import urllib3
        from datetime import date, timedelta
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
        root = CPPP_HOST
        session = requests.Session()
        session.verify = False
        session.headers.update({
            "User-Agent": self.user_agent,
            "Origin": root,
            "Referer": f"{root}/",
            "Accept": "application/json, text/plain, */*",
        })
        try:
            r_tok = session.get(f"{root}/nggepnic_home_service/home/getToken", timeout=20)
            if r_tok.status_code != 200:
                return None
            r_list = session.post(
                f"{root}/nggepnic_home_service/home/get-home-page-active-tenders",
                json=1,
                timeout=20,
            )
            if r_list.status_code != 200:
                return None
            raw_items = (r_list.json().get("latestTenders") or {}).get("latestTendersList") or []
        except Exception as ex:
            self.logger.warning(f"India Central NG-GePNIC API error: {ex}")
            return None

        self.n_raw = len(raw_items)
        tenders: List[TenderData] = []
        today = date.today()
        for item in raw_items:
            raw_id = (item.get("id") or item.get("referenceNo") or "").strip()
            if not raw_id:
                continue
            tender_id = f"IN_CENT_{raw_id}"
            if not FORCE_RESCRAPE and tender_id in self.existing_ids:
                self.n_duplicate += 1
                continue
            close_date = _parse_date(item.get("closingDate"))
            open_date = _parse_date(item.get("BidOpeningDate"))
            if close_date and close_date < (today - timedelta(days=1)):
                continue
            pub_date = today if (not close_date or close_date >= today) else close_date
            self.existing_ids.add(tender_id)
            record = TenderData.parse_and_validate({
                "tender_id": tender_id,
                "state": self.state_name,
                "organisation": "Central Government Department",
                "title": (item.get("tenderTitle") or "").strip() or f"Central Tender {tender_id}",
                "publish_date": pub_date,
                "closing_date": close_date or pub_date,
                "opening_date": open_date,
                "status": "Active",
                "link": f"{root}/#/",
                "details_link": f"{root}/#/",
                "source_website": f"{root}/",
                "scrape_method": "ng_gepnic_api",
            })
            if record:
                tenders.append(record)
        self.logger.info(f"India Central (NG-GePNIC) summary: {self.n_raw} portal rows, {len(tenders)} new, {self.n_duplicate} duplicates.")
        return tenders

    def extract_tenders(self) -> List[TenderData]:
        self.logger.info("Starting extraction for India Central via CPPP public endpoint.")
        tenders = []
        stop_early = False
        self.n_raw = 0
        self.n_duplicate = 0

        ng_tenders = self._extract_ng_gepnic()
        if ng_tenders is not None:
            return ng_tenders

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=HEADLESS_BROWSER,
                args=[
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-gpu",
                    "--disable-software-rasterizer",
                    "--disable-extensions",
                ],
            )
            context = browser.new_context(user_agent=self.user_agent)
            page = context.new_page()

            # Establish session cookies via home page
            try:
                max_attempts = 3
                _nav_ok = False
                for attempt in range(1, max_attempts + 1):
                    start_time = time.time()
                    try:
                        page.goto(self.CPPP_HOME, timeout=60000, wait_until="networkidle")
                        _nav_ok = True
                        break
                    except Exception as e:
                        elapsed = time.time() - start_time
                        self.logger.warning(
                            f"Portal: India Central\n"
                            f"Attempt: {attempt}/{max_attempts}\n"
                            f"URL: {self.CPPP_HOME}\n"
                            f"Error: {e}\n"
                            f"Elapsed: {elapsed:.1f}s"
                        )
                        if attempt < max_attempts:
                            page.wait_for_timeout(3000)
                if not _nav_ok:
                    self.logger.warning("Home page load failed after 3 attempts.")
            except Exception as e:
                self.logger.warning(f"Home page load warning (non-fatal): {e}")

            detail_page = context.new_page() if FETCH_DETAIL_PAGES else None
            detail_requests = 0

            # Requests session for high-speed details parsing
            req_session = requests.Session()
            def sync_cookies():
                try:
                    req_session.headers.update({
                        "User-Agent": self.user_agent,
                        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
                        "Accept-Language": "en-US,en;q=0.9",
                        "Connection": "keep-alive"
                    })
                    for cookie in context.cookies():
                        req_session.cookies.set(cookie["name"], cookie["value"], domain=cookie["domain"], path=cookie["path"])
                except Exception as ex:
                    self.logger.warning(f"Error syncing cookies: {ex}")

            last_first_tender_id = None

            for page_num in range(1, MAX_PAGES + 1):
                if stop_early:
                    break

                url = f"{self.CPPP_BASE}?page={page_num}"
                self.logger.info(f"Fetching India Central page {page_num}: {url}")

                # HTTP-first: faster than browser, no JS required for CPPP listing pages
                html_content = None
                try:
                    sync_cookies()
                    resp = req_session.get(url, timeout=30)
                    if resp.status_code == 200 and "list_table" in resp.text:
                        html_content = resp.text
                    else:
                        self.logger.warning(f"HTTP fetch returned {resp.status_code} or no table; falling back to browser.")
                except Exception as _http_err:
                    self.logger.warning(f"HTTP fetch failed ({_http_err}); falling back to browser.")

                if not html_content:
                    max_attempts = 3
                    _page_ok = False
                    for attempt in range(1, max_attempts + 1):
                        start_time = time.time()
                        try:
                            page.goto(url, timeout=60000, wait_until="load")
                            html_content = page.content()
                            sync_cookies()
                            _page_ok = True
                            break
                        except Exception as e:
                            elapsed = time.time() - start_time
                            self.logger.warning(
                                f"Portal: India Central\n"
                                f"Attempt: {attempt}/{max_attempts}\n"
                                f"URL: {url}\n"
                                f"Error: {e}\n"
                                f"Elapsed: {elapsed:.1f}s"
                            )
                            if attempt < max_attempts:
                                page.wait_for_timeout(3000)
                    if not _page_ok:
                        self.logger.error(f"Failed to load page {page_num} after {max_attempts} attempts.")
                        break

                soup = self.parse_html(html_content)
                rows = self.extract_table_rows(soup, selector="table.list_table tr", skip_header=True)
                if not rows:
                    self.logger.info(f"No table or data rows on page {page_num}. Stopping.")
                    break
                if not rows:
                    self.logger.info("No data rows. End of results.")
                    break

                # Stagnation page navigation check
                if rows:
                    first_row_cells = [td.get_text(strip=True) for td in rows[0].find_all("td")]
                    if len(first_row_cells) >= 5:
                        raw_ref = first_row_cells[4]
                        id_match = re.search(r"(20\d{2}_[a-zA-Z0-9_-]+_\d+(?:_\d+)?)", raw_ref)
                        current_first_id = id_match.group(1) if id_match else f"IND_{_split_tender_id(raw_ref)}"
                        if page_num > 1 and current_first_id == last_first_tender_id:
                            self.logger.warning("Detected page navigation stagnation (page contents did not change). Exiting pagination loop.")
                            break
                        last_first_tender_id = current_first_id

                page_added = 0
                self.n_raw += len(rows)
                for row in rows:
                    tds = row.find_all("td")
                    cells = [td.get_text(strip=True) for td in tds]
                    if len(cells) < 6:
                        continue

                    # columns: [sl, pub_date, close_date, open_date, title_ref_id, org]
                    pub_date = _parse_date(cells[1])
                    close_date = _parse_date(cells[2])
                    open_date = _parse_date(cells[3]) if len(cells) > 3 else None

                    if pub_date is None:
                        continue

                    if pub_date < self.start_date:
                        self.logger.info(
                            f"Tender dated {pub_date} < START_DATE. Stopping."
                        )
                        stop_early = True
                        break

                    raw_ref = cells[4]
                    # Clean CPPP Tender ID using robust regex matching (handles YYYY_ORG_ID_NUMBER etc)
                    id_match = re.search(r"(20\d{2}_[a-zA-Z0-9_-]+_\d+(?:_\d+)?)", raw_ref)
                    if id_match:
                        tender_id = id_match.group(1)
                    else:
                        tender_id = f"IND_{_split_tender_id(raw_ref)}"
                        
                    if not FORCE_RESCRAPE and tender_id in self.existing_ids:
                        self.logger.debug(f"Skipping existing tender {tender_id}")
                        self.n_duplicate += 1
                        continue
                        
                    # Add dynamically to existing_ids to prevent duplicates in the same run
                    self.existing_ids.add(tender_id)
                        
                    # Clean Title - strip off trailing [Tender ID / Ref No]
                    a_tag = tds[4].find('a') if len(tds) > 4 else None
                    if a_tag:
                        title = a_tag.get_text(strip=True)
                    else:
                        title = raw_ref.split("[")[0].strip() if "[" in raw_ref else raw_ref.split("/")[0].strip()
                    
                    title = re.sub(r'\s*\[[^\]]+\]\s*$', '', title).strip()
                    dept = cells[5].strip()

                    # Convert relative href to absolute URL
                    href = a_tag.get('href') if a_tag else None
                    link = urljoin(CPPP_HOST, href) if href else self.CPPP_HOME

                    # Try to extract a document link directly from listing last column (col 6).
                    # CPPP sometimes puts a download icon/link there ("--" means none).
                    listing_doc_link = None
                    if len(tds) > 6:
                        last_td = tds[6]
                        last_a = last_td.find('a', href=True)
                        if last_a:
                            raw_doc_href = last_a.get('href', '').strip()
                            if raw_doc_href and not raw_doc_href.startswith('#') and not raw_doc_href.startswith('javascript'):
                                resolved_doc = urljoin(CPPP_HOST, raw_doc_href)
                                from utils.url_helper import is_legitimate_doc_url
                                if is_legitimate_doc_url(resolved_doc, last_a.get_text(strip=True)):
                                    listing_doc_link = resolved_doc

                    # Detail Extraction Hook
                    # NOTE: CPPP tendersfullview URLs are captcha-protected — skip detail fetch.
                    # The `fetch_detail_fields` function has its own guard, but skipping here
                    # avoids wasted network round-trips and retry loops.
                    value, emd, status, location, pdf_link = None, None, None, None, listing_doc_link
                    cppp_captcha_protected = href and "tendersfullview" in str(href).lower()
                    details = {}

                    if FETCH_DETAIL_PAGES and detail_requests < DETAIL_FETCH_LIMIT and href and detail_page and not cppp_captcha_protected:
                        self.logger.info(f"Fetching detail page for {tender_id}...")
                        details = {}
                        for attempt in range(3):
                            try:
                                sync_cookies()
                                details = fetch_detail_fields(
                                    detail_page, link, self.logger, requests_session=req_session
                                )
                                break
                            except Exception as e:
                                self.logger.warning(f"Retry {attempt}: {e}")
                                try:
                                    detail_page.reload(timeout=15000)
                                    detail_page.wait_for_load_state("networkidle", timeout=15000)
                                except Exception:
                                    pass
                                detail_page.wait_for_timeout(2000)

                        if not details:
                            self.logger.error(f"Failed after 3 retries: {tender_id}")
                        else:
                            detail_requests += 1

                            if details.get("title"):
                                title = details["title"]
                            if details.get("department"):
                                dept = details["department"]
                            value = details.get("value")
                            emd = details.get("emd")
                            status = details.get("status")
                            location = details.get("location")
                            if details.get("doc_links"):
                                pdf_link = ", ".join(details["doc_links"])
                            if details.get("opening_date"):
                                parsed_open = _parse_date(details["opening_date"])
                                if parsed_open:
                                    open_date = parsed_open

                    detail_extras = {}
                    if details.get("work_description"):
                        detail_extras["work_description"] = details["work_description"]
                    elif cppp_captcha_protected and title:
                        # CPPP detail pages are CAPTCHA-protected; use listing title as scope fallback
                        detail_extras["work_description"] = title
                    if details.get("eligibility"):
                        detail_extras["eligibility"] = details["eligibility"]
                    if details.get("contract_type"):
                        detail_extras["contract_type"] = details["contract_type"]
                    if details.get("tender_type"):
                        detail_extras["tender_type"] = details["tender_type"]
                    if details.get("product_category"):
                        detail_extras["product_category"] = details["product_category"]
                    if details.get("tender_fee"):
                        detail_extras["tender_fee"] = details["tender_fee"]
                    if details.get("emd_percentage"):
                        detail_extras["emd_percentage"] = details["emd_percentage"]
                    if details.get("bid_validity_days"):
                        detail_extras["bid_validity_days"] = details["bid_validity_days"]
                    if details.get("period_of_work_days"):
                        detail_extras["period_of_work_days"] = details["period_of_work_days"]
                    if details.get("pincode"):
                        detail_extras["pincode"] = details["pincode"]

                    record = TenderData.parse_and_validate({
                        "tender_id": tender_id,
                        "title": title if len(title) >= 5 else f"Central Tender {tender_id}",
                        "organisation": dept,
                        "publish_date": pub_date,
                        "closing_date": close_date or pub_date,
                        "opening_date": open_date,
                        "value": value,
                        "emd": emd,
                        "status": status or "Active",
                        "location": location,
                        "pdf_link": pdf_link,
                        "link": link,
                        "source_website": self.CPPP_HOME,
                        "state": self.state_name,
                        **detail_extras,
                    })
                    if record:
                        tenders.append(record)
                        page_added += 1

                    if len(tenders) >= TARGET_RECORDS_INDIA_CENTRAL:
                        self.logger.info(
                            f"Reached target of {TARGET_RECORDS_INDIA_CENTRAL} for India Central."
                        )
                        stop_early = True
                        break

                self.logger.info(
                    f"Page {page_num}: {page_added} added (total: {len(tenders)})"
                )

                # If nothing added and no stop triggered, check if next page exists
                if page_added == 0 and not stop_early:
                    next_links = [
                        a["href"] for a in soup.find_all("a", href=True)
                        if f"page={page_num + 1}" in a.get("href", "")
                    ]
                    if not next_links:
                        self.logger.info("No next page link. Done.")
                        break

            if detail_page:
                detail_page.close()
            context.close()
            browser.close()

        self.logger.info(
            f"India Central summary: {self.n_raw} portal rows, "
            f"{len(tenders)} new, {self.n_duplicate} duplicates."
        )
        return tenders


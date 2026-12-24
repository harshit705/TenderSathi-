from bs4 import BeautifulSoup
"""
gepnic_base.py — Unified NIC GePNIC platform scraper adapter.
Implements data normalization (normalize_tender_data), GePNIC session recovery,
anti-stagnation breakers, page fingerprinting, and health telemetry.
"""
from typing import List, Dict, Tuple, Optional
from datetime import datetime, date, timedelta
from urllib.parse import urljoin, urlparse
import re
import hashlib
import requests
import time
import urllib3
from playwright.sync_api import sync_playwright

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

from .base_scraper import BaseScraper
from .gepnic_session import (
    bootstrap_gepnic_session,
    launch_gepnic_browser,
    new_gepnic_context,
)
from models import TenderData
from config import (
    MAX_PAGES,
    TARGET_RECORDS_PER_STATE,
    HEADLESS_BROWSER,
    FETCH_DETAIL_PAGES,
    DETAIL_FETCH_LIMIT,
    EXPIRED_TENDER_STOP_THRESHOLD,
    FORCE_RESCRAPE,
)
from .detail_extractor import fetch_detail_fields
from utils.date_helper import parse_date_robustly as _parse_date
from utils.currency_formatter import parse_tender_value
from utils.text_cleaner import clean_text


class GePNICScraper(BaseScraper):
    """
    Unified Platform Scraper Adapter for NIC GePNIC portals.
    Encapsulates all browser actions, cookie sync, parsing, and anti-stagnation safeguards.
    """

    def __init__(self, state_name: str, home_url: str, id_prefix: str):
        super().__init__(state_name=state_name, base_url=home_url)
        self.home_url = home_url
        self.id_prefix = id_prefix

        # Telemetry fields for health monitoring
        self.health_telemetry = {
            "last_successful_scrape": None,
            "session_failures": 0,
            "captcha_failures": 0,
            "zero_result_anomaly": False,
            "connection_failed": False,
            "extraction_success_ratio": 0.0,
            "response_time_ms": [],
            # Diagnostic counters (read by main_advanced.py after run)
            "n_raw": 0,
            "n_duplicate": 0,
            "n_expired": 0,
            "n_before_start": 0,
        }

    def normalize_tender_data(self, raw_data: Dict) -> Dict:
        """
        Unified Tender Schema Normalization Layer.
        Standardizes weird values, malformed titles, EMDs, dates, and links before DB validation.
        """
        normalized = {}

        # 1. Tender ID Normalization
        raw_id = raw_data.get("tender_id", "").strip()
        id_match = re.search(r"(20\d{2}_[a-zA-Z0-9_-]+_\d+(?:_\d+)?)", raw_id)
        if id_match:
            normalized["tender_id"] = id_match.group(1)
        else:
            cleaned_id = raw_id.split("[")[-1].replace("]", "").strip() if "[" in raw_id else raw_id.split("/")[-1].strip()
            normalized["tender_id"] = f"{self.id_prefix}_{cleaned_id}"

        # 2. Title Normalization: clean of trailing ID/Ref brackets and corrigendum numbers
        raw_title = raw_data.get("title", "").strip()
        cleaned_title = re.sub(r'\s*\[[^\]]+\]\s*$', '', raw_title).strip()
        cleaned_title = re.sub(r'\s*\(Ref[^)]+\)\s*$', '', cleaned_title).strip()
        if not cleaned_title or len(cleaned_title) < 5:
            cleaned_title = f"{self.state_name} Procurement Notice {normalized['tender_id']}"
        normalized["title"] = cleaned_title

        # 3. Department Normalization
        raw_dept = raw_data.get("organisation", "").strip()
        normalized["organisation"] = clean_text(raw_dept) if raw_dept else f"{self.state_name} Department"

        # 4. Dates Normalization: Force YYYY-MM-DD
        for date_field in ["publish_date", "closing_date", "opening_date"]:
            raw_date = raw_data.get(date_field)
            if raw_date:
                parsed = _parse_date(raw_date) if isinstance(raw_date, str) else raw_date
                normalized[date_field] = parsed
            else:
                normalized[date_field] = None

        # Fallback closing_date to publish_date
        if not normalized["closing_date"]:
            normalized["closing_date"] = normalized["publish_date"]

        # 5. Value Normalization: convert estimated costs into floating points (Lakhs/Crores -> INR)
        val = raw_data.get("value")
        if isinstance(val, (int, float)):
            normalized["value"] = float(val)
        elif isinstance(val, str):
            normalized["value"] = parse_tender_value(val)
        else:
            normalized["value"] = None

        # 6. EMD Normalization
        raw_emd = raw_data.get("emd")
        normalized["emd"] = clean_text(str(raw_emd)) if raw_emd else None

        # 7. Status Normalization
        raw_status = str(raw_data.get("status") or "").lower()
        if "cancel" in raw_status or "withdraw" in raw_status:
            normalized["status"] = "Cancelled"
        elif "re-tender" in raw_status or "retender" in raw_status:
            normalized["status"] = "Retendered"
        else:
            normalized["status"] = "Active"

        # 8. Location Normalization
        raw_loc = raw_data.get("location")
        normalized["location"] = clean_text(str(raw_loc)) if raw_loc else None

        # 9. Document & Portal Links and Provenance Metadata
        normalized["pdf_link"] = raw_data.get("pdf_link")
        normalized["details_link"] = raw_data.get("link") or raw_data.get("details_link") or self.home_url
        normalized["link"] = normalized["details_link"]
        normalized["source_website"] = self.home_url
        normalized["state"] = self.state_name
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        normalized["scraped_at"] = now_str
        normalized["last_verified_at"] = now_str
        normalized["portal_timestamp"] = normalized["publish_date"]
        normalized["scraper_name"] = self.__class__.__name__
        normalized["portal_name"] = self.state_name
        normalized["scrape_method"] = "playwright_html"
        normalized["parser_version"] = "2.1.0"

        return normalized

    def _is_captcha_page(self, page) -> bool:
        """True when the current page is the CAPTCHA-protected Advanced Search screen."""
        try:
            return (
                page.locator("input[name*='captcha' i], input[id*='captcha' i]").count() > 0
                or "Enter Captcha" in page.content()
            )
        except Exception:
            return False

    def _submit_date_search_form(self, page) -> bool:
        """Fill the date-range form and submit it to reveal the tender listing table."""
        if self._is_captcha_page(page):
            self.logger.warning(f"{self.state_name}: CAPTCHA page detected — cannot submit date form.")
            return False

        # Fill date range fields (90 days back → 90 days forward) before clicking submit
        from_date_str = (date.today() - timedelta(days=90)).strftime("%d-%m-%Y")
        to_date_str = (date.today() + timedelta(days=90)).strftime("%d-%m-%Y")
        date_field_pairs = [
            (["input[name='fromDate']", "input[name='dateFrom']", "input[name='startDate']",
              "input[id='txtFromDate']", "input[id='fromDate']"], from_date_str),
            (["input[name='toDate']", "input[name='dateTo']", "input[name='endDate']",
              "input[id='txtToDate']", "input[id='toDate']"], to_date_str),
        ]
        for selectors_group, val in date_field_pairs:
            for sel in selectors_group:
                try:
                    field = page.locator(sel)
                    if field.count() > 0:
                        field.first.fill(val)
                        break
                except Exception:
                    continue

        submit_selectors = [
            "input[type='submit']",
            "button[type='submit']",
            "input[value='Submit']",
            "input[value='Search']",
            "input[value='GO']",
            "input[value='Go']",
            "a:has-text('Submit')",
            # NOTE: "a:has-text('Search')" removed — it matches the top nav bar link on GePNIC
            # portals, not the form's Search button, causing a false-positive submit.
            "input[name='btnSubmit']",
            "input[name='submit']",
        ]
        for sel in submit_selectors:
            try:
                btn = page.locator(sel)
                if btn.count() > 0:
                    self.logger.info(f"{self.state_name}: submitting date form ({sel})")
                    btn.first.click(timeout=10000)
                    page.wait_for_load_state("domcontentloaded")
                    page.wait_for_timeout(3000)
                    # Validate: list_table has more than just a header row
                    if page.locator("table.list_table").count() > 0:
                        row_count = page.locator("table.list_table tr").count()
                        if row_count > 1:
                            self.logger.info(f"{self.state_name}: tender table found after form submit ({row_count-1} rows)")
                            return True
                    break
            except Exception:
                continue
        return False

    def _safe_click_tenders_by_date(self, page) -> bool:
        """Navigate to tender listing via menu nav. Prefers date-form links (no CAPTCHA)."""
        selectors = [
            # NOTE: "Active Tenders" is CAPTCHA-protected on GePNIC portals — do NOT include it
            "a:has-text('Tenders by Closing Date')",
            "a:has-text('Closing Date')",
            "a:has-text('Tenders by Date')",
            "a:has-text('Latest Tenders')",
            "a:has-text('Tenders')",
        ]

        for selector in selectors:
            try:
                btn = page.locator(selector)
                if btn.count() > 0:
                    btn.first.click(timeout=15000)
                    page.wait_for_load_state("domcontentloaded")
                    page.wait_for_timeout(3000)
                    # Check if tenders are already showing (list_table with >1 row)
                    if page.locator("table.list_table").count() > 0:
                        if page.locator("table.list_table tr").count() > 1:
                            return True
                    # Still on a date form — fill date range and submit
                    if self._submit_date_search_form(page):
                        return True
            except Exception:
                continue
        return False

    def _goto_listing_direct(self, page) -> bool:
        """Navigate directly to the tenders-by-closing-date URL and submit the date form."""
        # FrontEndTendersByDate and FrontEndLatestActiveTenders are CAPTCHA-protected
        # on GePNIC portals. FrontEndTendersByClosingDate is the CAPTCHA-free date form.
        listing_urls = [
            f"{self.home_url}?page=FrontEndTendersByClosingDate&service=page",
            f"{self.home_url}?page=FrontEndListTendersbyDate&service=page",
        ]
        for url in listing_urls:
            max_attempts = 3
            for attempt in range(1, max_attempts + 1):
                start_time = time.time()
                try:
                    self.logger.info(f"Portal: {self.state_name} | Listing attempt {attempt}/{max_attempts} → {url}")
                    page.goto(url, timeout=60000, wait_until="domcontentloaded")
                    page.wait_for_timeout(3000)
                    if self._is_captcha_page(page):
                        self.logger.warning(f"Portal: {self.state_name}\nAttempt: {attempt}/{max_attempts}\nURL: {url}\nError: CAPTCHA detected, skipping.")
                        break
                    # Date form is showing — fill it and submit (no CAPTCHA on this page)
                    if self._submit_date_search_form(page):
                        return True
                    break
                except Exception as ex:
                    elapsed = time.time() - start_time
                    self.logger.warning(
                        f"Portal: {self.state_name}\n"
                        f"Attempt: {attempt}/{max_attempts}\n"
                        f"URL: {url}\n"
                        f"Error: {ex}\n"
                        f"Elapsed: {elapsed:.1f}s"
                    )
                    if attempt < max_attempts:
                        page.wait_for_timeout(3000)
                    else:
                        self.logger.error(f"Direct listing URL failed after {max_attempts} attempts ({url})")
        return False

    def _click_closing_within_14_days(self, page) -> None:
        """Clicks 'Closing within 14 days' to view active tenders."""
        try:
            for selector in ["a:has-text('Closing within 14 days')", "text='Closing within 14 days'", "a:has-text('14 days')"]:
                btn = page.locator(selector)
                if btn.count() > 0:
                    self.logger.info(f"Clicking 'Closing within 14 days' on {self.state_name} portal.")
                    btn.first.click(timeout=10000)
                    page.wait_for_load_state("domcontentloaded")
                    page.wait_for_timeout(2000)
                    break
        except Exception as ex:
            self.logger.warning(f"Could not click 'Closing within 14 days' on {self.state_name}: {ex}")

    def _cell_looks_like_opening_date(self, text: str) -> bool:
        """True when column 3 is a date (7-col layout) rather than a tender reference."""
        if not text or re.search(r"20\d{2}_", text):
            return False
        return _parse_date(text) is not None

    def _scrape_page_rows(self, soup: BeautifulSoup) -> Tuple[List[Dict], bool]:
        """Parse GePNIC list_table rows and return scraped records."""
        records = []
        stop = False

        table = soup.find("table", class_="list_table")
        if not table:
            self.logger.warning(f"No list_table found on {self.state_name} page.")
            return records, True

        rows = table.find_all("tr")[1:]  # skip header row
        if not rows:
            self.logger.warning(f"No rows found in {self.state_name} list_table.")
            return records, True

        for row in rows:
            tds = row.find_all("td")
            cells = [td.get_text(strip=True) for td in tds]

            if len(cells) < 6:
                continue

            pub_date = _parse_date(cells[1]) if len(cells) > 1 else None
            close_date = _parse_date(cells[2]) if len(cells) > 2 else None

            if pub_date is None:
                continue

            if pub_date < self.start_date:
                continue

            open_date = None
            ref_idx = 3
            title_idx = 4
            dept_idx = 5
            raw_ref = ""
            title = ""
            a_tag = None

            if self._cell_looks_like_opening_date(cells[3]):
                open_date = _parse_date(cells[3])
                if len(cells) == 6:
                    combined = cells[4]
                    blocks = re.findall(r"\[(.*?)\]", combined)
                    if len(blocks) >= 3:
                        title = blocks[0].strip()
                        raw_ref = blocks[2].strip()
                    elif len(blocks) == 2:
                        title = blocks[0].strip()
                        raw_ref = blocks[1].strip()
                    elif len(blocks) == 1:
                        title = blocks[0].strip()
                        raw_ref = blocks[0].strip()
                    else:
                        title = combined.strip()
                        raw_ref = combined.strip()
                    ref_idx = 4
                    title_idx = 4
                    dept_idx = 5
                    a_tag = tds[4].find("a")
                else:
                    ref_idx = 4
                    title_idx = 5
                    dept_idx = 6
                    raw_ref = cells[ref_idx] if len(cells) > ref_idx else ""
                    a_tag = tds[ref_idx].find("a") if len(tds) > ref_idx else None
                    title = cells[title_idx].strip() if len(cells) > title_idx else ""
            else:
                raw_ref = cells[ref_idx] if len(cells) > ref_idx else ""
                a_tag = tds[ref_idx].find("a") if len(tds) > ref_idx else None
                title = cells[title_idx].strip() if len(cells) > title_idx else ""

            if not title and a_tag:
                title = a_tag.get_text(strip=True)
            if not title:
                title = raw_ref
            dept = cells[dept_idx].strip() if len(cells) > dept_idx else f"{self.state_name} Department"

            href = a_tag.get("href") if a_tag else None
            link = urljoin(self.base_url, href) if href else self.base_url

            records.append({
                "tender_id": raw_ref,
                "title": title,
                "organisation": dept,
                "publish_date": pub_date,
                "closing_date": close_date,
                "opening_date": open_date,
                "link": link
            })

        return records, stop

    def _extract_ng_gepnic(self) -> Optional[List[TenderData]]:
        """
        Primary extractor for NG-GePNIC portals (Vue SPA + /nggepnic_home_service JSON API).
        Returns:
            List[TenderData] when NG-GePNIC responded (or connection failed),
            None when /nggepnic_home_service is 404 (portal still on legacy Tapestry).
        """
        parsed = urlparse(self.home_url)
        root = f"{parsed.scheme}://{parsed.netloc}"
        session = requests.Session()
        session.verify = False
        session.headers.update({
            "User-Agent": self.user_agent,
            "Origin": root,
            "Referer": f"{root}/",
            "Accept": "application/json, text/plain, */*",
        })

        max_attempts = 3
        delay = 2.0
        r_tok = None
        for attempt in range(1, max_attempts + 1):
            t0 = time.time()
            try:
                r_tok = session.get(f"{root}/nggepnic_home_service/home/getToken", timeout=20)
                self.health_telemetry["response_time_ms"].append(int((time.time() - t0) * 1000))
                break
            except Exception as ex:
                self.logger.warning(f"{self.state_name}: NG-GePNIC getToken attempt {attempt}/{max_attempts} failed: {ex}")
                if attempt == max_attempts:
                    self.health_telemetry["connection_failed"] = True
                    self.health_telemetry["zero_result_anomaly"] = True
                    return []
                time.sleep(delay)
                delay *= 2

        if r_tok is None or r_tok.status_code == 404:
            return None
        if r_tok.status_code != 200:
            self.logger.warning(f"{self.state_name}: NG-GePNIC getToken returned HTTP {r_tok.status_code}")
            return None

        try:
            r_list = session.post(
                f"{root}/nggepnic_home_service/home/get-home-page-active-tenders",
                json=1,
                timeout=20,
            )
            if r_list.status_code != 200:
                self.logger.warning(f"{self.state_name}: NG-GePNIC active-tenders HTTP {r_list.status_code}")
                self.health_telemetry["zero_result_anomaly"] = True
                return []
            payload = r_list.json()
        except Exception as ex:
            self.logger.warning(f"{self.state_name}: NG-GePNIC active-tenders parse error: {ex}")
            self.health_telemetry["zero_result_anomaly"] = True
            return []

        raw_items = (payload.get("latestTenders") or {}).get("latestTendersList") or []
        self.health_telemetry["n_raw"] = len(raw_items)
        if not raw_items:
            self.logger.warning(f"{self.state_name}: NG-GePNIC returned 0 active tenders.")
            self.health_telemetry["zero_result_anomaly"] = True
            return []

        tenders: List[TenderData] = []
        today = date.today()
        for item in raw_items:
            raw_id = (item.get("id") or item.get("referenceNo") or "").strip()
            if not raw_id:
                continue
            tender_id = f"{self.id_prefix}_{raw_id}"

            if not FORCE_RESCRAPE and tender_id in self.existing_ids:
                self.health_telemetry["n_duplicate"] += 1
                continue

            close_date = _parse_date(item.get("closingDate"))
            open_date = _parse_date(item.get("BidOpeningDate"))
            if close_date and close_date < (today - timedelta(days=1)):
                self.health_telemetry["n_expired"] += 1
                continue

            pub_date = today if (not close_date or close_date >= today) else close_date
            title = (item.get("tenderTitle") or "").strip() or f"{self.state_name} Procurement Notice {tender_id}"
            now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            self.existing_ids.add(tender_id)
            record = TenderData.parse_and_validate({
                "tender_id": tender_id,
                "state": self.state_name,
                "organisation": f"{self.state_name} Department",
                "title": title,
                "publish_date": pub_date,
                "closing_date": close_date or pub_date,
                "opening_date": open_date,
                "status": "Active",
                "link": f"{root}/#/",
                "details_link": f"{root}/#/",
                "source_website": f"{root}/",
                "scraped_at": now_str,
                "scraper_name": self.__class__.__name__,
                "portal_name": self.state_name,
                "scrape_method": "ng_gepnic_api",
                "parser_version": "2.2.0",
            })
            if record:
                tenders.append(record)

        if tenders:
            self.health_telemetry["last_successful_scrape"] = datetime.now().isoformat()
        self.health_telemetry["zero_result_anomaly"] = len(tenders) == 0
        self.health_telemetry["extraction_success_ratio"] = (len(tenders) / len(raw_items) * 100.0) if raw_items else 0.0
        self.logger.info(
            f"{self.state_name} (NG-GePNIC) summary: {len(raw_items)} portal rows, "
            f"{len(tenders)} new, {self.health_telemetry['n_duplicate']} duplicates."
        )
        return tenders

    def extract_tenders(self) -> List[TenderData]:
        self.logger.info(f"Starting Unified GePNIC Extraction for {self.state_name}.")
        ng_result = self._extract_ng_gepnic()
        if ng_result is not None:
            return ng_result

        tenders = []
        total_found = 0
        total_extracted = 0

        with sync_playwright() as p:
            browser = launch_gepnic_browser(p, HEADLESS_BROWSER)
            context = new_gepnic_context(browser, self.user_agent)
            page = context.new_page()
            detail_page = context.new_page() if FETCH_DETAIL_PAGES else None
            if detail_page:
                try:
                    detail_page.goto(self.home_url, timeout=30000, wait_until="commit")
                except Exception:
                    pass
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

            try:
                self.logger.info(f"Visiting {self.state_name} portal home: {self.home_url}")
                _nav_ok = False
                max_attempts = 3
                for attempt in range(1, max_attempts + 1):
                    start_time = time.time()
                    try:
                        page.goto(self.home_url, timeout=90000, wait_until="domcontentloaded")
                        _nav_ok = True
                        break
                    except Exception as _nav_err:
                        elapsed = time.time() - start_time
                        self.logger.warning(
                            f"Portal: {self.state_name}\n"
                            f"Attempt: {attempt}/{max_attempts}\n"
                            f"URL: {self.home_url}\n"
                            f"Error: {_nav_err}\n"
                            f"Elapsed: {elapsed:.1f}s"
                        )
                        if attempt < max_attempts:
                            page.wait_for_timeout(3000)
                if not _nav_ok:
                    self.logger.error(f"{self.state_name}: portal unreachable after 3 attempts, skipping.")
                    self.health_telemetry["connection_failed"] = True
                    self.health_telemetry["zero_result_anomaly"] = True
                    return tenders
                page.wait_for_timeout(2000)

                # Proactively bootstrap the GePNIC session so direct listing URLs work
                # (visiting ?service=restart initialises the app session cookie)
                bootstrap_gepnic_session(page, self.home_url, self.logger)
                # Bootstrap leaves the browser on the restart URL; navigate back to home
                # so the nav-bar menu links are available for the fallback path.
                try:
                    page.goto(self.home_url, timeout=60000, wait_until="domcontentloaded")
                    page.wait_for_timeout(2000)
                except Exception as _e:
                    self.logger.warning(f"{self.state_name}: post-bootstrap home nav failed (non-fatal): {_e}")

                # PRIMARY: direct listing URL (Active Tenders — no date form required)
                success = self._goto_listing_direct(page)
                if not success:
                    # FALLBACK: menu navigation with auto form-submission
                    self.logger.warning(f"Direct URL failed for {self.state_name}; trying menu navigation.")
                    success = self._safe_click_tenders_by_date(page)
                if not success:
                    self.logger.error(f"Could not open {self.state_name} tender listing screen.")
                    self.health_telemetry["session_failures"] += 1
                    return tenders

                self._click_closing_within_14_days(page)

                sync_cookies()
                last_page_fingerprint = None
                expired_count = 0

                for page_num in range(1, MAX_PAGES + 1):
                    self.logger.info(f"{self.state_name} page {page_num}...")
                    # Wait for list_table to be loaded/rendered (handles dynamic loading delays)
                    try:
                        page.wait_for_selector("table.list_table", timeout=8000)
                    except Exception:
                        pass

                    html = page.content()
                    soup = self.parse_html(html)

                    # Session expired / wall checks
                    if page_num == 1 and not soup.find("table", class_="list_table"):
                        self.logger.warning(f"{self.state_name}: session error or missing list_table on first load; bootstrapping session.")
                        self.health_telemetry["session_failures"] += 1
                        bootstrap_gepnic_session(page, self.home_url, self.logger)
                        page.goto(self.home_url, timeout=60000, wait_until="domcontentloaded")
                        page.wait_for_timeout(2000)
                        self._safe_click_tenders_by_date(page)
                        self._click_closing_within_14_days(page)
                        
                        try:
                            page.wait_for_selector("table.list_table", timeout=8000)
                        except Exception:
                            pass
                            
                        html = page.content()
                        soup = self.parse_html(html)
                        sync_cookies()

                    raw_records, should_stop = self._scrape_page_rows(soup)

                    if not raw_records:
                        self.logger.warning(f"{self.state_name} page {page_num} returned 0 rows.")
                        if page_num == 1:
                            # Save a screenshot so we can see exactly what the browser landed on
                            try:
                                ss_path = f"logs/{self.state_name.lower().replace(' ', '_')}_page1_empty.png"
                                page.screenshot(path=ss_path)
                                self.logger.info(f"{self.state_name}: debug screenshot saved → {ss_path}")
                            except Exception:
                                pass
                            self.logger.warning(f"{self.state_name}: retrying after session bootstrap + direct listing URL.")
                            bootstrap_gepnic_session(page, self.home_url, self.logger)
                            # Navigate back to home then try listing again (same proactive flow as start)
                            try:
                                page.goto(self.home_url, timeout=60000, wait_until="domcontentloaded")
                                page.wait_for_timeout(2000)
                            except Exception:
                                pass
                            if not self._goto_listing_direct(page):
                                self._safe_click_tenders_by_date(page)
                            self._click_closing_within_14_days(page)
                            sync_cookies()
                            html = page.content()
                            soup = self.parse_html(html)
                            raw_records, should_stop = self._scrape_page_rows(soup)
                        if not raw_records:
                            break

                    # 1. Anti-Stagnation Check (Page Fingerprinting)
                    # Create an MD5 hash of the first row's Tender ID on this page
                    current_first_id = raw_records[0]["tender_id"]
                    page_fingerprint = hashlib.md5(current_first_id.encode('utf-8')).hexdigest()
                    if page_num > 1 and page_fingerprint == last_page_fingerprint:
                        self.logger.warning("Anti-Stagnation Shield Triggered: page contents are identical to previous page. Exiting pagination loop.")
                        break
                    last_page_fingerprint = page_fingerprint

                    total_found += len(raw_records)
                    self.health_telemetry["n_raw"] += len(raw_records)

                    for r in raw_records:
                        normalized = self.normalize_tender_data(r)
                        tender_id = normalized["tender_id"]

                        closing = normalized.get("closing_date")
                        # Allow tenders closing today; only flag ones already past yesterday
                        if closing and closing < (date.today() - timedelta(days=1)):
                            expired_count += 1
                            self.health_telemetry["n_expired"] += 1
                            if expired_count >= EXPIRED_TENDER_STOP_THRESHOLD:
                                self.logger.info(
                                    f"Hit {expired_count} expired tenders — stopping {self.state_name} pagination early."
                                )
                                should_stop = True
                                break

                        if not FORCE_RESCRAPE and tender_id in self.existing_ids:
                            self.logger.debug(f"Skipping existing tender {tender_id}")
                            self.health_telemetry["n_duplicate"] += 1
                            continue

                        self.existing_ids.add(tender_id)

                        # Sync cookies and fetch details
                        if normalized["publish_date"] and normalized["publish_date"] < self.start_date:
                            self.health_telemetry["n_before_start"] += 1
                            continue
                        if normalized["publish_date"] and normalized["publish_date"] >= self.start_date:
                            if FETCH_DETAIL_PAGES and detail_requests < DETAIL_FETCH_LIMIT and normalized["link"] and detail_page:
                                self.logger.info(f"Fetching details for {tender_id}...")
                                details = {}
                                start_time_ms = time.time()
                                for attempt in range(3):
                                    try:
                                        sync_cookies()
                                        details = fetch_detail_fields(
                                            detail_page, normalized["link"], self.logger, requests_session=req_session
                                        )
                                        break
                                    except Exception as e:
                                        self.logger.warning(f"Detail fetch retry {attempt + 1}: {e}")
                                        try:
                                            detail_page.reload(timeout=15000)
                                            detail_page.wait_for_load_state("networkidle", timeout=15000)
                                        except Exception:
                                            pass
                                        detail_page.wait_for_timeout(2000)

                                elapsed_ms = int((time.time() - start_time_ms) * 1000)
                                self.health_telemetry["response_time_ms"].append(elapsed_ms)

                                if not details:
                                    self.logger.error(f"Failed details fetch: {tender_id}")
                                    self.health_telemetry["captcha_failures"] += 1
                                else:
                                    detail_requests += 1
                                    if details.get("title"): normalized["title"] = details["title"]
                                    if details.get("department"): normalized["organisation"] = details["department"]
                                    normalized["value"] = details.get("value")
                                    normalized["emd"] = details.get("emd")
                                    if details.get("status"):
                                        normalized["status"] = details["status"]
                                    normalized["location"] = details.get("location")
                                    normalized["pdf_link"] = ", ".join(details["doc_links"]) if details.get("doc_links") else None
                                    if details.get("opening_date"):
                                        parsed_open = _parse_date(details["opening_date"])
                                        if parsed_open:
                                            normalized["opening_date"] = parsed_open
                                    if details.get("work_description"):
                                        normalized["work_description"] = details["work_description"]
                                    if details.get("eligibility"):
                                        normalized["eligibility"] = details["eligibility"]
                                    if details.get("contract_type"):
                                        normalized["contract_type"] = details["contract_type"]
                                    if details.get("tender_type"):
                                        normalized["tender_type"] = details["tender_type"]
                                    if details.get("product_category"):
                                        normalized["product_category"] = details["product_category"]
                                    if details.get("tender_fee"):
                                        normalized["tender_fee"] = details["tender_fee"]
                                    if details.get("emd_percentage"):
                                        normalized["emd_percentage"] = details["emd_percentage"]
                                    if details.get("bid_validity_days"):
                                        normalized["bid_validity_days"] = details["bid_validity_days"]
                                    if details.get("period_of_work_days"):
                                        normalized["period_of_work_days"] = details["period_of_work_days"]
                                    if details.get("pincode"):
                                        normalized["pincode"] = details["pincode"]

                            record = TenderData.parse_and_validate(normalized)
                            if record:
                                tenders.append(record)
                                total_extracted += 1

                        if len(tenders) >= TARGET_RECORDS_PER_STATE:
                            self.logger.info(f"Reached target threshold of {TARGET_RECORDS_PER_STATE} for {self.state_name}.")
                            should_stop = True
                            break

                    self.logger.info(f"Page {page_num} processed. Collected {len(tenders)} valid tenders.")

                    if should_stop:
                        break

                    # Navigate to next page using standard GEPNIC pagination button
                    try:
                        next_btn = page.locator("a#linkFwd")
                        if next_btn.count() == 0:
                            self.logger.info(f"No Next page button. {self.state_name} pagination done.")
                            break
                        next_btn.first.click(timeout=15000)
                        page.wait_for_load_state("domcontentloaded")
                        page.wait_for_timeout(2000)
                        sync_cookies()
                    except Exception as e:
                        self.logger.warning(f"Could not click next page in {self.state_name}: {e}")
                        break

            except Exception as e:
                self.logger.error(f"{self.state_name} pipeline failed with exception: {e}")
                try:
                    page.screenshot(path=f"logs/{self.state_name.lower().replace(' ', '_')}_main_error.png")
                except Exception:
                    pass
            finally:
                if detail_page:
                    detail_page.close()
                context.close()
                browser.close()

        # Update health telemetry metrics
        if total_extracted > 0:
            self.health_telemetry["last_successful_scrape"] = datetime.now().isoformat()
        self.health_telemetry["zero_result_anomaly"] = (total_found == 0)
        self.health_telemetry["extraction_success_ratio"] = (total_extracted / total_found * 100) if total_found > 0 else 0.0

        self.logger.info(
            f"{self.state_name} summary: "
            f"{self.health_telemetry['n_raw']} portal rows, "
            f"{len(tenders)} new, "
            f"{self.health_telemetry['n_duplicate']} duplicates, "
            f"{self.health_telemetry['n_expired']} expired, "
            f"{self.health_telemetry['n_before_start']} pre-start-date. "
            f"Health ratio: {self.health_telemetry['extraction_success_ratio']:.1f}%"
        )
        return tenders

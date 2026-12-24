from bs4 import BeautifulSoup
"""
gujarat.py - Gujarat eProcurement scraper.
Parses nProcure listing pages and enriches records with EMD, location, and document links.
"""
from typing import List, Optional
import re
import time
from playwright.sync_api import sync_playwright

from .base_scraper import BaseScraper
from models import TenderData
from config import (
    TARGET_RECORDS_PER_STATE,
    HEADLESS_BROWSER,
    FETCH_DETAIL_PAGES,
    DETAIL_FETCH_LIMIT,
    FORCE_RESCRAPE,
)
from .detail_extractor import extract_field, _extract_doc_links
from utils.date_helper import parse_date_robustly as _parse_date
from utils.url_helper import is_legitimate_doc_url, normalize_url
from utils.currency_formatter import parse_tender_value
from utils.text_cleaner import clean_text


class GujaratScraper(BaseScraper):

    HOME_NPROCURE = "https://tender.nprocure.com/"

    def __init__(self):
        super().__init__(
            state_name="Gujarat",
            base_url="https://tender.nprocure.com/"
        )

    def _extract_listing_fields(self, brief_html: str, tds) -> dict:
        """Parse inline nProcure brief text and anchor tags for extra fields."""
        extras = {"emd": None, "location": None, "pdf_link": None, "link": self.HOME_NPROCURE}

        emd_match = re.search(
            r"(?:EMD|Earnest Money(?:\s+Deposit)?)\s*(?:Amount)?\s*[:\-]?\s*([^\n;]+)",
            brief_html,
            re.IGNORECASE,
        )
        if emd_match:
            extras["emd"] = emd_match.group(1).strip()

        loc_match = re.search(
            r"(?:Location|Place of Work|Work Location)\s*[:\-]?\s*([^\n;]+)",
            brief_html,
            re.IGNORECASE,
        )
        if loc_match:
            extras["location"] = loc_match.group(1).strip()

        doc_links = []
        detail_link = None
        if len(tds) > 1:
            for a in tds[1].find_all("a", href=True):
                href = a.get("href", "").strip()
                if not href or href.startswith("#") or href.startswith("javascript"):
                    continue
                resolved = normalize_url(href, self.HOME_NPROCURE)
                link_text = a.get_text(strip=True).lower()
                if is_legitimate_doc_url(resolved, link_text):
                    if resolved not in doc_links:
                        doc_links.append(resolved)
                elif "detail" in link_text or "view" in link_text or "tender" in resolved.lower():
                    detail_link = resolved

        if doc_links:
            extras["pdf_link"] = "; ".join(doc_links)
        if detail_link:
            extras["link"] = detail_link

        return extras

    def _scrape_nprocure(self, page) -> List[dict]:
        """Parse nProcure records from the currently loaded page (no navigation)."""
        records = []
        try:
            html = page.content()
            soup = self.parse_html(html)

            rows = self.extract_table_rows(soup, selector="table tbody tr", skip_header=False)
            if not rows:
                self.logger.warning("No table or data rows found on nProcure.")
                return records
            self.logger.info(f"Found {len(rows)} rows in nProcure table.")

            for i, row in enumerate(rows):
                tds = row.find_all("td")
                if len(tds) < 2:
                    continue

                brief_html = tds[1].get_text(separator=" ", strip=True)

                tender_id_match = re.search(r"Tender Id\s*:\s*(\d+)", brief_html, re.IGNORECASE)
                tender_id_val = tender_id_match.group(1) if tender_id_match else f"NPRO_{i}"
                tender_id = f"GUJ_{tender_id_val}"

                close_match = re.search(
                    r"Last Date & Time For Submission\s*:\s*(\d{2}-\d{2}-\d{4})",
                    brief_html,
                    re.IGNORECASE,
                )
                close_date = None
                if close_match:
                    close_date = _parse_date(close_match.group(1))
                else:
                    dates = re.findall(r"\d{2}-\d{2}-\d{4}", brief_html)
                    if dates:
                        close_date = _parse_date(dates[-1])

                pub_match = re.search(
                    r"Document Downloading Start Date\s*:\s*(\d{2}-\d{2}-\d{4})",
                    brief_html,
                    re.IGNORECASE,
                )
                pub_date = _parse_date(pub_match.group(1)) if pub_match else close_date

                open_match = re.search(
                    r"(?:Bid\s+)?Opening\s+Date\s*(?:&\s*Time)?\s*:\s*(\d{2}-\d{2}-\d{4})",
                    brief_html,
                    re.IGNORECASE,
                )
                open_date = _parse_date(open_match.group(1)) if open_match else None

                if pub_date is None or pub_date < self.start_date:
                    continue

                title_match = re.search(
                    r"Name Of Work\s*:\s*(.*?)(?:Corrigendum|Estimated Contract Value|Last Date)",
                    brief_html,
                    re.IGNORECASE,
                )
                title = title_match.group(1).strip() if title_match else f"Gujarat Tender {tender_id_val}"
                title = re.sub(r"\s*\[[^\]]+\]\s*$", "", title).strip()

                org = brief_html.split("Tender Id")[0].strip() if "Tender Id" in brief_html else "Gujarat Department"

                value_match = re.search(r"Estimated Contract Value\s*:?\s*(.*?)(?:Last Date|Document|Closing|$)", brief_html, re.IGNORECASE)
                value_str = value_match.group(1).strip() if value_match else None
                value = parse_tender_value(value_str) if value_str else None

                listing_extras = self._extract_listing_fields(brief_html, tds)

                records.append({
                    "tender_id": tender_id,
                    "title": title,
                    "organisation": org,
                    "publish_date": pub_date,
                    "closing_date": close_date or pub_date,
                    "opening_date": open_date,
                    "value": value,
                    "emd": listing_extras["emd"],
                    "status": "Active",
                    "location": listing_extras["location"],
                    "pdf_link": listing_extras["pdf_link"],
                    "link": listing_extras["link"],
                    "source_website": self.HOME_NPROCURE,
                    "state": self.state_name,
                    "_row_index": i,
                })

        except Exception as e:
            self.logger.warning(f"nProcure scraping failed: {e}")

        return records

    def _fetch_nprocure_detail_html(self, page, context, row_index: int) -> Optional[str]:
        """nProcure listing rows have no real hrefs — 'Name Of Work' is a form
        POST submitted via onclick, opening the detail page in a new tab. Click
        it and capture that tab's HTML instead of navigating to a URL."""
        try:
            row = page.locator("table tbody tr").nth(row_index)
            link = row.locator("a:has-text('Name Of Work')").first
            if link.count() == 0:
                return None
            with context.expect_page(timeout=10000) as popup_info:
                link.click(timeout=8000)
            popup = popup_info.value
            popup.wait_for_load_state("domcontentloaded", timeout=15000)
            popup.wait_for_timeout(800)
            html = popup.content()
            popup.close()
            return html
        except Exception as e:
            self.logger.warning(f"Gujarat: detail popup fetch failed for row {row_index}: {e}")
            return None

    def _enrich_with_details(self, record: dict, page, context) -> None:
        """Merge detail-page fields into a listing record by clicking through
        to nProcure's actual tender detail popup (see _fetch_nprocure_detail_html)."""
        row_index = record.get("_row_index")
        if row_index is None:
            return
        html = self._fetch_nprocure_detail_html(page, context, row_index)
        if not html:
            return

        soup = BeautifulSoup(html, "html.parser")

        title = extract_field(soup, ["Tender title/Name Of Project", "Description of Material/Name of Work"])
        if title:
            record["title"] = clean_text(title)
            record["work_description"] = clean_text(title)

        dept = extract_field(soup, ["Department", "Organization Name"])
        if dept:
            record["organisation"] = clean_text(dept)

        location = extract_field(soup, ["Location"])
        if location:
            record["location"] = clean_text(location)

        raw_value = extract_field(soup, ["Estimated Cost Value", "Estimated Cost", "Contract Value"])
        parsed_value = parse_tender_value(raw_value) if raw_value else None
        if parsed_value is not None:
            record["value"] = parsed_value

        tender_type = extract_field(soup, ["Tender Type"])
        if tender_type:
            record["tender_type"] = clean_text(tender_type)

        product_category = extract_field(soup, ["Product Category"])
        if product_category:
            record["product_category"] = clean_text(product_category)

        contract_type = extract_field(soup, ["Form of Contract"])
        if contract_type:
            record["contract_type"] = clean_text(contract_type)

        bid_validity = extract_field(soup, ["Bid validity"])
        if bid_validity:
            record["bid_validity_days"] = clean_text(bid_validity)

        period_of_work = extract_field(soup, ["Period of Completion/Delivery Period", "Period Of Work"])
        if period_of_work:
            record["period_of_work_days"] = clean_text(period_of_work)

        tender_fee = extract_field(soup, ["Bidding Processing Fee"])
        if tender_fee:
            record["tender_fee"] = clean_text(tender_fee)

        doc_links = _extract_doc_links(soup, self.HOME_NPROCURE)
        if doc_links:
            record["pdf_link"] = "; ".join(doc_links)
            record["link"] = doc_links[0]

    def _extract_nprocure_http(self) -> List[TenderData]:
        """
        Primary HTTP extractor using nProcure's public closing report endpoint:
        POST https://tender.nprocure.com/beforeLoginBidSubmissionClosingReport
        Locates columns by header text rather than hardcoded positions.
        """
        import requests
        import urllib3
        from datetime import date, timedelta
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

        session = requests.Session()
        session.verify = False
        session.headers.update({"User-Agent": self.user_agent})
        tenders: List[TenderData] = []

        for attempt in range(1, 4):
            try:
                session.get(self.HOME_NPROCURE, timeout=20)
                resp = session.post(f"{self.HOME_NPROCURE.rstrip('/')}/beforeLoginBidSubmissionClosingReport", timeout=25)
                if resp.status_code != 200 or "<table" not in resp.text.lower():
                    self.logger.warning(f"Gujarat HTTP report attempt {attempt}/3 returned status {resp.status_code}")
                    time.sleep(2 * attempt)
                    continue

                soup = BeautifulSoup(resp.text, "html.parser")
                tables = soup.find_all("table")
                target_table = None
                col_map = {}
                for tbl in tables:
                    first_tr = tbl.find("tr")
                    if not first_tr:
                        continue
                    headers = [c.get_text(" ", strip=True).lower() for c in first_tr.find_all(["th", "td"])]
                    if any("tender id" in h for h in headers):
                        target_table = tbl
                        for idx, h in enumerate(headers):
                            if "tender id" in h:
                                col_map["tender_id"] = idx
                            elif "ifb" in h or "notice" in h:
                                col_map["title"] = idx
                            elif "tender type" in h:
                                col_map["tender_type"] = idx
                            elif "last date" in h or "submission" in h:
                                col_map["closing_date"] = idx
                        break

                if not target_table:
                    return []

                current_org = "Gujarat Department"
                today = date.today()
                rows = target_table.find_all("tr")[1:]
                for row in rows:
                    tds = row.find_all("td")
                    if len(tds) == 1:
                        org_txt = tds[0].get_text(" ", strip=True)
                        if org_txt:
                            current_org = org_txt
                        continue
                    if len(tds) < 4:
                        continue

                    self.n_raw += 1
                    tid_raw = tds[col_map.get("tender_id", 1)].get_text(" ", strip=True)
                    if not tid_raw:
                        continue
                    tender_id = f"GUJ_{tid_raw}"

                    if not FORCE_RESCRAPE and tender_id in self.existing_ids:
                        self.n_duplicate += 1
                        continue
                    if len(tenders) >= TARGET_RECORDS_PER_STATE:
                        break

                    close_str = tds[col_map.get("closing_date", 4)].get_text(" ", strip=True)
                    close_date = _parse_date(close_str)
                    if close_date and close_date < (today - timedelta(days=1)):
                        continue
                    pub_date = today if (not close_date or close_date >= today) else close_date
                    notice = tds[col_map.get("title", 2)].get_text(" ", strip=True)
                    t_type = tds[col_map.get("tender_type", 3)].get_text(" ", strip=True)

                    self.existing_ids.add(tender_id)
                    record = TenderData.parse_and_validate({
                        "tender_id": tender_id,
                        "state": self.state_name,
                        "organisation": current_org,
                        "title": notice or f"Gujarat Tender {tid_raw}",
                        "publish_date": pub_date,
                        "closing_date": close_date or pub_date,
                        "tender_type": t_type or None,
                        "status": "Active",
                        "link": self.HOME_NPROCURE,
                        "details_link": self.HOME_NPROCURE,
                        "source_website": self.HOME_NPROCURE,
                        "scrape_method": "requests_html",
                    })
                    if record:
                        tenders.append(record)

                self.logger.info(f"Gujarat (HTTP) summary: {self.n_raw} portal rows, {len(tenders)} new, {self.n_duplicate} duplicates.")
                return tenders
            except Exception as ex:
                self.logger.warning(f"Gujarat HTTP attempt {attempt}/3 failed: {ex}")
                time.sleep(2 * attempt)
        return []

    def extract_tenders(self) -> List[TenderData]:
        self.logger.info("Starting extraction for Gujarat (nProcure).")
        tenders = []
        detail_requests = 0
        self.n_raw = 0
        self.n_duplicate = 0

        http_tenders = self._extract_nprocure_http()
        if http_tenders:
            return http_tenders

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=HEADLESS_BROWSER,
                args=[
                    "--disable-blink-features=AutomationControlled",
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-gpu",
                    "--disable-software-rasterizer",
                    "--disable-extensions",
                ],
            )
            context = browser.new_context(
                ignore_https_errors=True,
                user_agent=self.user_agent,
            )
            page = context.new_page()

            try:
                self.logger.info(f"Visiting {self.HOME_NPROCURE}")
                _nav_ok = False
                max_attempts = 3
                for attempt in range(1, max_attempts + 1):
                    start_time = time.time()
                    try:
                        page.goto(self.HOME_NPROCURE, timeout=60000, wait_until="domcontentloaded")
                        _nav_ok = True
                        break
                    except Exception as e:
                        elapsed = time.time() - start_time
                        self.logger.warning(
                            f"Portal: Gujarat\n"
                            f"Attempt: {attempt}/{max_attempts}\n"
                            f"URL: {self.HOME_NPROCURE}\n"
                            f"Error: {e}\n"
                            f"Elapsed: {elapsed:.1f}s"
                        )
                        if attempt < max_attempts:
                            page.wait_for_timeout(3000)
                if not _nav_ok:
                    raise RuntimeError("Failed to reach Gujarat nProcure home page after 3 attempts.")

                page_num = 1
                while page_num <= 15:
                    self.logger.info(f"Scraping nProcure page {page_num}...")

                    try:
                        page.wait_for_selector("table tbody tr", timeout=15000)
                    except Exception as e:
                        self.logger.warning(f"Timeout waiting for nProcure table: {e}")
                        break

                    page.wait_for_timeout(2000)
                    page_records = self._scrape_nprocure(page)

                    self.n_raw += len(page_records)
                    for r in page_records:
                        if not FORCE_RESCRAPE and r["tender_id"] in self.existing_ids:
                            self.n_duplicate += 1
                            continue
                        if len(tenders) >= TARGET_RECORDS_PER_STATE:
                            break

                        self.existing_ids.add(r["tender_id"])

                        if (
                            FETCH_DETAIL_PAGES
                            and detail_requests < DETAIL_FETCH_LIMIT
                            and r.get("_row_index") is not None
                        ):
                            self.logger.info(f"Fetching Gujarat detail for {r['tender_id']}...")
                            self._enrich_with_details(r, page, context)
                            detail_requests += 1

                        record = TenderData.parse_and_validate(r)
                        if record:
                            tenders.append(record)

                    self.logger.info(f"nProcure page {page_num} returned {len(page_records)} records")

                    if len(tenders) >= TARGET_RECORDS_PER_STATE:
                        break

                    next_btns = page.locator("a:has-text('Next')")
                    if next_btns.count() > 0:
                        try:
                            next_btns.first.click(timeout=30000)
                        except Exception as _e:
                            self.logger.warning(f"Gujarat Next button timeout on page {page_num}: {_e}")
                            break
                        page.wait_for_timeout(3000)
                        page_num += 1
                    else:
                        break

            except Exception as e:
                self.logger.error(f"Gujarat scraper error: {e}")
                try:
                    page.screenshot(path="logs/gujarat_error.png")
                except Exception:
                    pass
            finally:
                context.close()
                browser.close()

        self.logger.info(
            f"Gujarat summary: {self.n_raw} portal rows, "
            f"{len(tenders)} new, {self.n_duplicate} duplicates."
        )
        return tenders

"""
chhattisgarh.py - Chhattisgarh eProcurement scraper (CHIPS platform).

Chhattisgarh migrated off the shared NIC GePNIC template (old /nicgep/app now
404s) to a bespoke platform ("CHIPS e-Tendering") at eproc.cgstate.gov.in/CHEPS.
Its sign-in page embeds a public "live tender" listing (no login required):
POSTing loadAlldata=Y to the sign-in action re-renders the page with every
open tender in a marquee table. Individual tender detail pages (also public)
carry the department name and bid-opening date, which aren't in the listing.
"""
from typing import List, Optional
import re
import time
from datetime import date, datetime
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

from .base_scraper import BaseScraper
from models import TenderData
from config import TARGET_RECORDS_PER_STATE, FORCE_RESCRAPE, FETCH_DETAIL_PAGES, DETAIL_FETCH_LIMIT


class ChhattisgarhScraper(BaseScraper):

    HOME_URL = "https://eproc.cgstate.gov.in/CHEPS/security/getSignInAction.do"
    RFQ_URL = "https://eproc.cgstate.gov.in/CHEPS/business/rfq.action"
    ID_PREFIX = "CG"

    def __init__(self):
        super().__init__(state_name="Chhattisgarh", base_url=self.HOME_URL)

    def _get_csrf_token(self, html: str) -> Optional[str]:
        m = re.search(r"OWASP_CSRFTOKEN\s+value=([A-Za-z0-9\-]+)", html)
        return m.group(1) if m else None

    @staticmethod
    def _parse_listing_date(text: str) -> Optional[date]:
        try:
            return datetime.strptime(text.strip(), "%Y-%m-%d %I:%M:%S %p").date()
        except Exception:
            return None

    @staticmethod
    def _parse_detail_date(text: str) -> Optional[date]:
        try:
            cleaned = re.sub(r"\s*IST\s*$", "", text.strip())
            return datetime.strptime(cleaned, "%d %b, %Y %I:%M:%S %p").date()
        except Exception:
            return None

    def _fetch_detail(self, session: requests.Session, token: str, rfq_id: str, rfq_part: str) -> dict:
        """Fetch the tender detail page for department name + opening date."""
        details = {}
        try:
            resp = session.post(
                self.RFQ_URL,
                data={
                    "rfqId": rfq_id,
                    "rfqPartNumber": rfq_part,
                    "printFlag": "N",
                    "methodName": "viewRfq",
                    "documentStatus": "AAS",
                    "documentOwner": "",
                    "openRfqFlag": "Y",
                    "responseFlag": "",
                    "OWASP_CSRFTOKEN": token,
                },
                headers={"Referer": self.HOME_URL},
                timeout=self.timeout,
            )
            soup = BeautifulSoup(resp.text, "html.parser")
            for label_td in soup.find_all("td", class_="fieldLabel"):
                label = label_td.get_text(strip=True)
                field_td = label_td.find_next_sibling("td", class_="field")
                if not field_td:
                    continue
                if label == "Organization Name":
                    bold = field_td.find("b")
                    details["department"] = (bold.get_text(strip=True) if bold else field_td.get_text(strip=True))
                elif label == "Bid Open Date (Scheduled)":
                    details["opening_date"] = self._parse_detail_date(field_td.get_text(strip=True))
                elif label == "Procurement Category":
                    details["product_category"] = field_td.get_text(strip=True)
                elif label == "NIT Type":
                    details["tender_type"] = field_td.get_text(strip=True)
                elif label == "Detailed Description":
                    details["work_description"] = field_td.get_text(strip=True)
                elif label == "Tender Category":
                    details["contract_type"] = field_td.get_text(strip=True)
                elif label == "BID VALIDITY PERIOD (in days)":
                    details["bid_validity_days"] = field_td.get_text(strip=True)
                elif label == "Tender / Work Completion Time (in months)":
                    details["period_of_work_days"] = field_td.get_text(strip=True)
                elif label == "Tender/Processing/Bid Fees":
                    details["tender_fee"] = re.sub(r"\s+", " ", field_td.get_text(strip=True))

            doc_links = []
            for a in soup.find_all("a", href=True):
                href = a["href"]
                if "doc.action" in href and "methodName=openAttachment" in href:
                    resolved = urljoin("https://eproc.cgstate.gov.in/CHEPS/", href)
                    if resolved not in doc_links:
                        doc_links.append(resolved)
            if doc_links:
                details["doc_links"] = doc_links
        except Exception as ex:
            self.logger.warning(f"Chhattisgarh: detail fetch failed for rfq {rfq_id}: {ex}")
        return details

    def extract_tenders(self) -> List[TenderData]:
        self.logger.info("Starting extraction for Chhattisgarh (CHIPS).")
        tenders: List[TenderData] = []

        session = requests.Session()
        session.headers.update({"User-Agent": self.user_agent})

        live_resp = None
        max_retries = 3
        delay = 2.0
        for attempt in range(1, max_retries + 1):
            try:
                req_timeout = max(self.timeout, 45)
                resp = session.get(self.HOME_URL, timeout=req_timeout)
                token = self._get_csrf_token(resp.text)
                if not token:
                    self.logger.error("Chhattisgarh: could not obtain CSRF token, aborting.")
                    return tenders

                live_resp = session.post(
                    self.HOME_URL,
                    data={"loadAlldata": "Y", "OWASP_CSRFTOKEN": token},
                    headers={"Referer": self.HOME_URL},
                    timeout=req_timeout,
                )
                break
            except Exception as ex:
                self.logger.warning(f"Chhattisgarh: attempt {attempt}/{max_retries} to load live tender list failed: {ex}")
                if attempt == max_retries:
                    self.logger.error("Chhattisgarh: failed to load live tender list after retries.")
                    return tenders
                time.sleep(delay)
                delay *= 2

        soup = BeautifulSoup(live_resp.text, "html.parser")
        rows = soup.select("tr.clickable-row")
        if not rows:
            self.logger.warning("Chhattisgarh: no tender rows found in live listing.")
            return tenders
        self.logger.info(f"Chhattisgarh: found {len(rows)} rows in live listing.")

        detail_requests = 0
        for row in rows:
            data_href = row.get("data-href", "")
            m = re.search(r"viewRfq\((\d+),\s*(\d+)\)", data_href)
            if not m:
                continue
            rfq_id, rfq_part = m.group(1), m.group(2)
            tender_id = f"{self.ID_PREFIX}_{rfq_id}"

            if not FORCE_RESCRAPE and tender_id in self.existing_ids:
                continue
            if len(tenders) >= TARGET_RECORDS_PER_STATE:
                break

            cells = row.find_all("td")
            if len(cells) < 6:
                continue

            pub_date = self._parse_listing_date(cells[2].get_text(strip=True))
            close_date = self._parse_listing_date(cells[3].get_text(strip=True))
            if pub_date is None or close_date is None or pub_date < self.start_date:
                continue

            tooltip = cells[4].select_one(".tooltiptext")
            title = tooltip.get_text(strip=True) if tooltip else cells[4].get_text(strip=True)

            pac_text = cells[5].get_text(strip=True)
            tender_value = None
            try:
                tender_value = float(pac_text) if pac_text else None
            except ValueError:
                pass

            details = {}
            if FETCH_DETAIL_PAGES and detail_requests < DETAIL_FETCH_LIMIT:
                details = self._fetch_detail(session, token, rfq_id, rfq_part)
                detail_requests += 1

            self.existing_ids.add(tender_id)
            record = TenderData.parse_and_validate({
                "tender_id": tender_id,
                "state": self.state_name,
                "organisation": details.get("department") or "Chhattisgarh Department",
                "title": title or f"Chhattisgarh Tender {rfq_id}",
                "publish_date": pub_date,
                "closing_date": close_date,
                "opening_date": details.get("opening_date"),
                "value": tender_value,
                "status": "Active",
                "tender_type": details.get("tender_type"),
                "product_category": details.get("product_category"),
                "contract_type": details.get("contract_type"),
                "work_description": details.get("work_description"),
                "bid_validity_days": details.get("bid_validity_days"),
                "period_of_work_days": details.get("period_of_work_days"),
                "tender_fee": details.get("tender_fee"),
                "pdf_link": "; ".join(details["doc_links"]) if details.get("doc_links") else None,
                "link": f"{self.RFQ_URL}?rfqId={rfq_id}&rfqPartNumber={rfq_part}",
                "source_website": self.HOME_URL,
            })
            if record:
                tenders.append(record)

        self.logger.info(f"Chhattisgarh summary: {len(rows)} portal rows, {len(tenders)} new.")
        return tenders

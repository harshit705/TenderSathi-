"""
bihar.py - Bihar eProcurement scraper (EPSV2Web platform).

Bihar migrated off the shared NIC GePNIC template (old /nicgep/app now 404s)
to a bespoke Angular SPA at /EPSV2Web/. Tender data isn't in server-rendered
HTML; the page calls a JSON REST API (/rest/openarea/getTenderList) protected
by a WAF that rejects bare HTTP clients (returns "Expected Fishing or Hacking
attack" for any request that doesn't originate from a real browser session).
So instead of parsing HTML, we drive a real Playwright session and capture
the JSON the page's own Angular controller fetches.

Per-tender detail fields (bid validity, tender fee, contract-type-equivalent)
come from a second REST call, /rest/quotation/previewTenderByTenderId, which
is subject to the same WAF — so it's called via page.evaluate(fetch(...)),
running inside the already-authenticated browser page rather than a
standalone HTTP client, instead of clicking through the UI per tender.
"""
from typing import List, Optional
from datetime import datetime
import time

from playwright.sync_api import sync_playwright

from .base_scraper import BaseScraper
from models import TenderData
from config import TARGET_RECORDS_PER_STATE, HEADLESS_BROWSER, FORCE_RESCRAPE, FETCH_DETAIL_PAGES, DETAIL_FETCH_LIMIT


class BiharScraper(BaseScraper):

    HOME_URL = "https://eproc2.bihar.gov.in/EPSV2Web/"
    ID_PREFIX = "BH"

    def __init__(self):
        super().__init__(state_name="Bihar", base_url=self.HOME_URL)

    @staticmethod
    def _epoch_ms_to_date(ms):
        if not ms:
            return None
        try:
            return datetime.fromtimestamp(ms / 1000).date()
        except Exception:
            return None

    def _fetch_tender_preview(self, page, tender_id: int, jwt: str) -> Optional[dict]:
        """Fetch /rest/quotation/previewTenderByTenderId from inside the
        authenticated page context. The WAF rejects this call (500, "Expected
        Fishing or Hacking attack") unless the Angular app's own Authorization
        bearer token — issued by /rest/login/provideTokenObject on page load —
        is attached; cookies/credentials alone aren't enough."""
        try:
            return page.evaluate(
                """async (args) => {
                    const res = await fetch(
                        window.location.origin + '/EPSV2Web/rest/quotation/previewTenderByTenderId?tenderId=' + args.tenderId,
                        { method: 'POST', credentials: 'include', headers: { 'Authorization': args.jwt, 'X-Requested-With': 'XMLHttpRequest' } }
                    );
                    if (!res.ok) return null;
                    return await res.json();
                }""",
                {"tenderId": tender_id, "jwt": jwt},
            )
        except Exception as ex:
            self.logger.warning(f"Bihar: preview fetch failed for tender {tender_id}: {ex}")
            return None

    def extract_tenders(self) -> List[TenderData]:
        self.logger.info("Starting extraction for Bihar (EPSV2Web).")
        tenders: List[TenderData] = []
        raw_tenders: List[dict] = []
        raw_orgs: List[dict] = []
        raw_types: List[dict] = []
        raw_categories: List[dict] = []
        auth: dict = {"jwt": None}

        def capture_response(response):
            url = response.url
            try:
                if url.endswith("/rest/openarea/getTenderList"):
                    payload = response.json()
                    if isinstance(payload, list):
                        raw_tenders.extend(payload)
                elif "/rest/organization/loadAllDeptWithParent" in url:
                    payload = response.json()
                    if isinstance(payload, list):
                        raw_orgs.extend(payload)
                elif "/rest/master/getMasterListForOpenareaTenderListing" in url:
                    payload = response.json()
                    if isinstance(payload, dict):
                        raw_types.extend(payload.get("rfqTypeList") or [])
                        raw_categories.extend(payload.get("rfqCategoryList") or [])
                elif "/rest/login/provideTokenObject" in url:
                    payload = response.json()
                    if isinstance(payload, dict) and payload.get("jwt"):
                        auth["jwt"] = payload["jwt"]
            except Exception as ex:
                self.logger.warning(f"Bihar: failed to parse API response from {url}: {ex}")

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=HEADLESS_BROWSER,
                args=[
                    "--disable-blink-features=AutomationControlled",
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-gpu",
                ],
            )
            context = browser.new_context(ignore_https_errors=True, user_agent=self.user_agent)
            page = context.new_page()
            page.on("response", capture_response)

            try:
                self.logger.info(f"Visiting Bihar portal home: {self.HOME_URL}")
                _nav_ok = False
                max_attempts = 3
                for attempt in range(1, max_attempts + 1):
                    start_time = time.time()
                    try:
                        page.goto(self.HOME_URL, timeout=60000, wait_until="domcontentloaded")
                        _nav_ok = True
                        break
                    except Exception as e:
                        elapsed = time.time() - start_time
                        self.logger.warning(
                            f"Portal: Bihar\n"
                            f"Attempt: {attempt}/{max_attempts}\n"
                            f"URL: {self.HOME_URL}\n"
                            f"Error: {e}\n"
                            f"Elapsed: {elapsed:.1f}s"
                        )
                        if attempt < max_attempts:
                            page.wait_for_timeout(3000)
                if not _nav_ok:
                    raise RuntimeError("Failed to reach Bihar portal home after 3 attempts.")
                page.wait_for_timeout(3000)
                page.click("a[ng-click*='latestTenders']", timeout=15000)
                page.wait_for_timeout(8000)

                if not raw_tenders:
                    self.logger.warning("Bihar: no tender records captured from API.")
                    return tenders

                org_map = {o.get("organizationId"): o.get("organizationName") for o in raw_orgs if isinstance(o, dict)}
                type_map = {t.get("rfqtypeId"): t.get("description") for t in raw_types if isinstance(t, dict)}
                category_map = {c.get("rfqcategoryId"): c.get("description") for c in raw_categories if isinstance(c, dict)}
                self.logger.info(f"Bihar: captured {len(raw_tenders)} raw records from API.")

                detail_requests = 0
                for rec in raw_tenders:
                    tender_ref = rec.get("currenttenderrefno")
                    if not tender_ref:
                        continue
                    tender_id = f"{self.ID_PREFIX}_{tender_ref.strip()}"

                    if not FORCE_RESCRAPE and tender_id in self.existing_ids:
                        continue
                    if len(tenders) >= TARGET_RECORDS_PER_STATE:
                        break

                    pub_date = self._epoch_ms_to_date(rec.get("currentTenderPublishDate"))
                    close_date = self._epoch_ms_to_date(rec.get("currentbidEndDate"))
                    open_date = self._epoch_ms_to_date(rec.get("currentbidOpenDate"))

                    if pub_date is None or close_date is None or pub_date < self.start_date:
                        continue

                    dept = org_map.get(rec.get("currentdeptid")) or org_map.get(rec.get("currentorgid")) or "Government of Bihar"
                    tender_type = type_map.get(rec.get("currenttendertypeid"))
                    product_category = category_map.get(rec.get("currenttendercatid"))

                    bid_validity_days = None
                    tender_fee = None
                    contract_type = None
                    numeric_tender_id = rec.get("currenttenderid")
                    if FETCH_DETAIL_PAGES and detail_requests < DETAIL_FETCH_LIMIT and numeric_tender_id and auth["jwt"]:
                        preview = self._fetch_tender_preview(page, numeric_tender_id, auth["jwt"])
                        detail_requests += 1
                        if preview:
                            offer_validity = preview.get("offerValidity")
                            if offer_validity:
                                bid_validity_days = str(offer_validity)
                            contract_type = (preview.get("tenderPreviewMap") or {}).get("procCat")
                            # tender_fee is present somewhere in this response but buried in a
                            # deeply nested, undocumented templateFieldList structure that would
                            # need correlating multiple fields by position/code to extract reliably
                            # — not worth it for one field; leave as N/A like period_of_work_days/pincode.

                    self.existing_ids.add(tender_id)
                    record = TenderData.parse_and_validate({
                        "tender_id": tender_id,
                        "state": self.state_name,
                        "organisation": dept,
                        "title": rec.get("currentdescription") or tender_ref,
                        "publish_date": pub_date,
                        "closing_date": close_date,
                        "opening_date": open_date,
                        "status": "Active",
                        "tender_type": tender_type,
                        "product_category": product_category,
                        "bid_validity_days": bid_validity_days,
                        "tender_fee": tender_fee,
                        "contract_type": contract_type,
                        "link": f"{self.HOME_URL}openarea/tenderListingPage.action#latestTenders",
                        "source_website": self.HOME_URL,
                    })
                    if record:
                        tenders.append(record)
            except Exception as e:
                self.logger.error(f"Bihar: navigation/capture failed: {e}")
            finally:
                context.close()
                browser.close()

        self.logger.info(f"Bihar summary: {len(raw_tenders)} portal rows, {len(tenders)} new.")
        return tenders

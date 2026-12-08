"""
base_scraper.py — Abstract base class for all eProcurement scrapers.
Implements rotating user agents, custom session management, retry blocks, and browser/Selenium fallback mechanisms.
"""
from abc import ABC, abstractmethod
import random
import time
import requests
import logging
from bs4 import BeautifulSoup
from typing import List, Optional, Dict
from datetime import datetime

from config import START_DATE, USER_AGENTS, REQUEST_TIMEOUT
from models import TenderData


class BaseScraper(ABC):
    """
    Every portal-specific scraper inherits from BaseScraper.
    Ensures consistent headers, retries, rotating user-agents, and fallback triggers.
    """

    def __init__(self, state_name: str, base_url: str):
        self.state_name = state_name
        self.base_url = base_url
        self.start_date = START_DATE
        self.timeout = REQUEST_TIMEOUT
        self.existing_ids: set = set()  # Populated dynamically by orchestration
        self.logger = logging.getLogger(f"TenderSystem.Scraper.{self.state_name.replace(' ', '')}")

        # Choose a random initial User-Agent
        self.user_agent = random.choice(USER_AGENTS)
        self.session = requests.Session()
        self._reset_session_headers()

        # Initialize ScraperMetrics for execution tracking
        from utils.metrics import ScraperMetrics, ScrapeStatus
        self.metrics = ScraperMetrics(
            portal_name=self.state_name,
            status=ScrapeStatus.SKIPPED,
            start_time=datetime.now()
        )

    def _reset_session_headers(self):
        """Rotates the User-Agent and refreshes standard headers."""
        self.user_agent = random.choice(USER_AGENTS)
        self.session.headers.clear()
        self.session.headers.update({
            "User-Agent": self.user_agent,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
            "Accept-Encoding": "gzip, deflate, br",
            "Connection": "keep-alive"
        })

    def request_with_retry(self, url: str, method: str = "GET", data: Optional[Dict] = None, 
                           max_retries: int = 3, backoff_factor: float = 2.0) -> Optional[requests.Response]:
        """
        Executes HTTP requests using the active requests session,
        incorporating rotating user agents, timeouts, and exponential backoff retry.
        """
        delay = backoff_factor
        for attempt in range(1, max_retries + 1):
            try:
                self.logger.debug(f"[{attempt}/{max_retries}] Sending {method} to {url}")
                if method.upper() == "POST":
                    response = self.session.post(url, data=data, timeout=self.timeout)
                else:
                    response = self.session.get(url, timeout=self.timeout)
                
                # Check status
                response.raise_for_status()
                return response
            except (requests.RequestException, Exception) as e:
                self.logger.warning(f"Attempt {attempt} failed for {url}: {e}")
                if attempt == max_retries:
                    self.logger.error(f"Failed to fetch {url} after {max_retries} retries.")
                    return None
                
                # Settle delay
                time.sleep(delay)
                delay *= backoff_factor
                self._reset_session_headers()  # Rotate User Agent on failure

        return None

    def execute_selenium_fallback(self, url: str) -> Optional[str]:
        """
        Selenium fallback handler to execute Javascript and bypass basic anti-bot blocks
        if regular requests fails. Returns page source HTML.
        """
        self.logger.info(f"Triggering Selenium Fallback for: {url}")
        try:
            from selenium import webdriver
            from selenium.webdriver.chrome.options import Options
            
            chrome_options = Options()
            chrome_options.add_argument("--headless=new")
            chrome_options.add_argument("--no-sandbox")
            chrome_options.add_argument("--disable-dev-shm-usage")
            chrome_options.add_argument(f"--user-agent={self.user_agent}")
            
            # Initialize driver
            driver = webdriver.Chrome(options=chrome_options)
            try:
                driver.get(url)
                time.sleep(3)  # Wait for scripts to execute
                html = driver.page_source
                return html
            finally:
                driver.quit()
        except Exception as e:
            self.logger.error(f"Selenium fallback failed for {url}: {e}")
            return None


    def parse_html(self, html_content: str) -> BeautifulSoup:
        """
        Safely parses HTML string into a BeautifulSoup object.
        """
        return BeautifulSoup(html_content, "html.parser")

    def get_soup(self, url: str, method: str = "GET", data: Optional[Dict] = None, 
                 max_retries: int = 3) -> Optional[BeautifulSoup]:
        """
        Fetches a URL with retries and immediately parses it into a BeautifulSoup object.
        """
        response = self.request_with_retry(url, method=method, data=data, max_retries=max_retries)
        if response and response.text:
            return self.parse_html(response.text)
        return None

    def extract_table_rows(self, soup: BeautifulSoup, selector: str = "table tbody tr", skip_header: bool = True) -> List:
        """
        Safely extracts rows from a parsed BeautifulSoup object using a CSS selector.
        """
        if not soup:
            return []
            
        # If the selector implies a specific class or structure, we can use select()
        elements = soup.select(selector)
        if not elements:
            # Fallback to general table finding if a direct css selector fails
            if "table" in selector:
                table = soup.find("table")
                if table:
                    # try to find tbody, if not fallback to all tr in table
                    tbody = table.find("tbody")
                    elements = tbody.find_all("tr") if tbody else table.find_all("tr")
                
        if not elements:
            return []
            
        if skip_header and len(elements) > 1:
            return elements[1:]
        return elements

    def extract_text(self, element, selector: str = None) -> str:
        """
        Safely extracts text from a BeautifulSoup element, optionally finding a sub-element first.
        """
        if not element:
            return ""
        if selector:
            target = element.select_one(selector)
            if not target:
                return ""
            return target.get_text(separator=" ", strip=True)
        return element.get_text(separator=" ", strip=True)

    @abstractmethod
    def extract_tenders(self) -> List[TenderData]:
        """
        Main extraction interface. Subclasses must implement custom parsing logic.
        Must return list of fully validated TenderData objects.
        """
        pass

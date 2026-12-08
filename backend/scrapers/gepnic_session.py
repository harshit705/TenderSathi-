"""
Playwright helpers for NIC GePNIC portals (Rajasthan, Haryana, etc.).
These sites often return an HTML error page ("session expired") when the tender
listing URL is opened without a valid app session. The portal suggests visiting
``?service=restart`` first to re-establish the session.
"""
from __future__ import annotations

import logging
from playwright.sync_api import Browser, BrowserContext, Page, Playwright


_CHROMIUM_ARGS = (
    "--disable-blink-features=AutomationControlled",
    "--no-sandbox",                
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",       # /dev/shm is tiny in containers; use /tmp instead
    "--disable-gpu",
    "--disable-software-rasterizer",
    "--disable-extensions",
)


def launch_gepnic_browser(p: Playwright, headless: bool) -> Browser:
    return p.chromium.launch(headless=headless, args=list(_CHROMIUM_ARGS))


def new_gepnic_context(browser: Browser, user_agent: str) -> BrowserContext:
    ctx = browser.new_context(
        user_agent=user_agent,
        viewport={"width": 1366, "height": 768},
        locale="en-IN",
        timezone_id="Asia/Kolkata",
    )
    ctx.add_init_script(
        "Object.defineProperty(navigator, 'webdriver', {get: () => undefined});"
    )
    return ctx


def is_gepnic_session_error(html: str) -> bool:
    if not html:
        return False
    lower = html.lower()
    return "session in the client area has expired" in lower


def bootstrap_gepnic_session(
    page: Page,
    app_root_url: str,
    logger: logging.Logger,
    *,
    timeout_ms: int = 60000,
    settle_ms: int = 2500,
) -> None:
    base = app_root_url.rstrip("/")
    restart_url = f"{base}?service=restart"
    logger.info(f"GePNIC session bootstrap: {restart_url}")
    page.goto(restart_url, timeout=timeout_ms, wait_until="domcontentloaded")
    page.wait_for_timeout(settle_ms)

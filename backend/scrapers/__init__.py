from .gujarat import GujaratScraper
from .india_eprocure import IndiaCentralScraper
from .bihar import BiharScraper
from .chhattisgarh import ChhattisgarhScraper
from .gepnic_base import GePNICScraper

# Centralized configurations for all GePNIC-based state scrapers
# NOTE: Bihar and Chhattisgarh migrated off the shared NIC GePNIC template to
# their own bespoke platforms (EPSV2Web / CHIPS) and are handled by dedicated
# scrapers above instead of GePNICScraper — see BiharScraper/ChhattisgarhScraper.
GEPNIC_CONFIGS = [
    {"state_name": "Rajasthan", "home_url": "https://eproc.rajasthan.gov.in/nicgep/app", "id_prefix": "RJ"},
    {"state_name": "Haryana", "home_url": "https://etenders.hry.nic.in/nicgep/app", "id_prefix": "HR"},
    {"state_name": "Uttar Pradesh", "home_url": "https://etender.up.nic.in/nicgep/app", "id_prefix": "UP"},
    {"state_name": "Madhya Pradesh", "home_url": "https://mptenders.gov.in/nicgep/app", "id_prefix": "MP"},
    {"state_name": "West Bengal", "home_url": "https://wbtenders.gov.in/nicgep/app", "id_prefix": "WB"},
    {"state_name": "Maharashtra", "home_url": "https://mahatenders.gov.in/nicgep/app", "id_prefix": "MH"},
    {"state_name": "Delhi", "home_url": "https://govtprocurement.delhi.gov.in/nicgep/app", "id_prefix": "DL"},
    {"state_name": "Assam", "home_url": "https://assamtenders.gov.in/nicgep/app", "id_prefix": "AS"},
    # 10 New States
    {"state_name": "Kerala", "home_url": "https://etenders.kerala.gov.in/nicgep/app", "id_prefix": "KL"},
    {"state_name": "Odisha", "home_url": "https://tendersodisha.gov.in/nicgep/app", "id_prefix": "OD"},
    {"state_name": "Jharkhand", "home_url": "https://jharkhandtenders.gov.in/nicgep/app", "id_prefix": "JH"},
    {"state_name": "Himachal Pradesh", "home_url": "https://hptenders.gov.in/nicgep/app", "id_prefix": "HP"},
    {"state_name": "Jammu & Kashmir", "home_url": "https://jktenders.gov.in/nicgep/app", "id_prefix": "JK"},
    {"state_name": "Goa", "home_url": "https://etender.goa.gov.in/nicgep/app", "id_prefix": "GA"},
    {"state_name": "Arunachal Pradesh", "home_url": "https://arunachaltenders.gov.in/nicgep/app", "id_prefix": "AR"},
    {"state_name": "Tamil Nadu", "home_url": "https://tntenders.gov.in/nicgep/app", "id_prefix": "TN"},
    {"state_name": "Punjab", "home_url": "https://eproc.punjab.gov.in/nicgep/app", "id_prefix": "PB"},
    {"state_name": "Uttarakhand", "home_url": "https://uktenders.gov.in/nicgep/app", "id_prefix": "UT"},
    {"state_name": "Sikkim", "home_url": "https://sikkimtender.gov.in/nicgep/app", "id_prefix": "SK"},
    {"state_name": "Tripura", "home_url": "https://tripuratenders.gov.in/nicgep/app", "id_prefix": "TR"},
    {"state_name": "Meghalaya", "home_url": "https://meghalayatenders.gov.in/nicgep/app", "id_prefix": "ML"},
    {"state_name": "Manipur", "home_url": "https://manipurtenders.gov.in/nicgep/app", "id_prefix": "MN"},
    # Mizoram removed: old home_url is dead (DNS doesn't resolve) and the state has
    # migrated off GePNIC entirely to a bespoke platform (tender.mizoram.gov.in,
    # Bootstrap/jQuery, no /nicgep/app) — needs its own custom scraper like
    # Bihar/Chhattisgarh, not a URL swap. Follow-up, not done here.
    {"state_name": "Nagaland", "home_url": "https://nagalandtenders.gov.in/nicgep/app", "id_prefix": "NL"},
    {"state_name": "Puducherry", "home_url": "https://pudutenders.gov.in/nicgep/app", "id_prefix": "PY"},
    {"state_name": "Chandigarh", "home_url": "https://etenders.chd.nic.in/nicgep/app", "id_prefix": "CH"},
    {"state_name": "Ladakh", "home_url": "https://tenders.ladakh.gov.in/nicgep/app", "id_prefix": "LD"},
    # Andaman & Nicobar: old home_url (andamantenders.gov.in) is dead. The only
    # candidate found (eprocure.andaman.gov.in) still has real GePNIC URLs indexed
    # by Google but currently fails DNS resolution (SERVFAIL) — site may be down,
    # not necessarily gone. Left unresolved rather than guessed at; needs a re-check.
    {"state_name": "Andaman & Nicobar", "home_url": "https://andamantenders.gov.in/nicgep/app", "id_prefix": "AN"},
    {"state_name": "Lakshadweep", "home_url": "https://tendersutl.gov.in/nicgep/app", "id_prefix": "LK"},
    {"state_name": "Dadra & Nagar Haveli", "home_url": "https://dnhtenders.gov.in/nicgep/app", "id_prefix": "DN"},
]

# Export all scraper factories (custom classes and GePNIC-configured lambda functions)
SCRAPER_FACTORIES = [
    # Custom Scrapers
    GujaratScraper,
    IndiaCentralScraper,
    BiharScraper,
    ChhattisgarhScraper,
] + [
    # GePNIC Scrapers
    lambda cfg=cfg: GePNICScraper(
        state_name=cfg["state_name"],
        home_url=cfg["home_url"],
        id_prefix=cfg["id_prefix"]
    )
    for cfg in GEPNIC_CONFIGS
]

__all__ = [
    "GujaratScraper",
    "IndiaCentralScraper",
    "BiharScraper",
    "ChhattisgarhScraper",
    "GePNICScraper",
    "SCRAPER_FACTORIES",
]

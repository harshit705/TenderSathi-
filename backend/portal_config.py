"""
portal_config.py - Portal-specific configuration and selectors.
Centralizes portal metadata and DOM selectors for easier maintenance.
"""
from dataclasses import dataclass, field
from typing import Dict, List, Optional
from enum import Enum

# sdf
class DateFormat(str, Enum):
    """Supported date formats for different portals."""
    GEP_STANDARD = "%d-%b-%Y"  # 13-May-2026
    GEP_WITH_TIME = "%d-%b-%Y %I:%M %p"  # 13-May-2026 04:06 PM
    SLASH_DMY = "%d/%m/%Y"  # 13/05/2026
    ISO_FORMAT = "%Y-%m-%d"  # 2026-05-13


@dataclass
class PortalSelector:
    """CSS/XPath selectors for a portal."""
    table_class: str = "list_table"
    headers_row_skip: int = 1
    columns: Dict[str, int] = field(default_factory=dict)
    # Column mapping: {"tender_id": 3, "title": 4, "department": 5, "published_date": 1, ...}
    pagination_next_button: str = "a:has-text('Next')"
    
    def get_column_index(self, field_name: str) -> Optional[int]:
        """Get column index for field."""
        return self.columns.get(field_name)


@dataclass
class PortalConfig:
    """Configuration for a single portal/state."""
    name: str
    state_name: str
    portal_type: str  # "GePNIC", "nProcure", "CPPP", "Other"
    base_url: str
    home_url: str
    listing_url: str
    
    # Connection settings
    headless_browser: bool = True
    browser_timeout_ms: int = 30000
    page_wait_time_ms: int = 2000
    
    # Date settings
    date_formats: List[DateFormat] = field(default_factory=lambda: [DateFormat.GEP_STANDARD])
    
    # DOM selectors
    selectors: PortalSelector = field(default_factory=PortalSelector)
    
    # Rate limiting
    max_requests_per_minute: int = 15
    
    # Pagination
    max_pages: int = 50
    supports_pagination: bool = True
    
    # Metadata extraction
    extract_tender_value: bool = True
    extract_document_link: bool = True
    
    # Portal-specific metadata
    metadata: Dict = field(default_factory=dict)
    
    def to_dict(self) -> Dict:
        """Convert to dictionary."""
        return {
            "name": self.name,
            "state_name": self.state_name,
            "portal_type": self.portal_type,
            "base_url": self.base_url,
            "max_pages": self.max_pages,
            "max_requests_per_minute": self.max_requests_per_minute,
        }


class PortalRegistry:
    """Registry of all supported portals."""
    
    RAJASTHAN = PortalConfig(
        name="Rajasthan eProcurement",
        state_name="Rajasthan",
        portal_type="GePNIC",
        base_url="https://eproc.rajasthan.gov.in/nicgep/app",
        home_url="https://eproc.rajasthan.gov.in/nicgep/app",
        listing_url="https://eproc.rajasthan.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )
    
    HARYANA = PortalConfig(
        name="Haryana eProcurement",
        state_name="Haryana",
        portal_type="GePNIC",
        base_url="https://etenders.hry.nic.in/nicgep/app",
        home_url="https://etenders.hry.nic.in/nicgep/app",
        listing_url="https://etenders.hry.nic.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )
    
    GUJARAT = PortalConfig(
        name="Gujarat eProcurement",
        state_name="Gujarat",
        portal_type="nProcure/GePNIC",
        base_url="https://tender.nprocure.com/",
        home_url="https://tender.nprocure.com/",
        listing_url="https://tender.nprocure.com/",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY, DateFormat.ISO_FORMAT],
        max_requests_per_minute=10,  # More conservative
        metadata={"fallback_url": "https://eproc1.gujarat.gov.in/gstender/app"}
    )
    
    INDIA_CENTRAL = PortalConfig(
        name="India Central eProcurement (CPPP)",
        state_name="India Central",
        portal_type="CPPP",
        base_url="https://eprocure.gov.in/cppp/latestactivetendersnew/cpppdata",
        home_url="https://eprocure.gov.in/cppp/latestactivetendersnew",
        listing_url="https://eprocure.gov.in/cppp/latestactivetendersnew/cpppdata?page=1",
        date_formats=[DateFormat.GEP_WITH_TIME, DateFormat.GEP_STANDARD],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "opening_date": 3, "tender_id": 4, "department": 5}
        ),
        max_requests_per_minute=20,
    )
    
    UTTAR_PRADESH = PortalConfig(
        name="Uttar Pradesh eProcurement",
        state_name="Uttar Pradesh",
        portal_type="GePNIC",
        base_url="https://etender.up.nic.in/nicgep/app",
        home_url="https://etender.up.nic.in/nicgep/app",
        listing_url="https://etender.up.nic.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    MADHYA_PRADESH = PortalConfig(
        name="Madhya Pradesh eProcurement",
        state_name="Madhya Pradesh",
        portal_type="GePNIC",
        base_url="https://mptenders.gov.in/nicgep/app",
        home_url="https://mptenders.gov.in/nicgep/app",
        listing_url="https://mptenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    WEST_BENGAL = PortalConfig(
        name="West Bengal eProcurement",
        state_name="West Bengal",
        portal_type="GePNIC",
        base_url="https://wbtenders.gov.in/nicgep/app",
        home_url="https://wbtenders.gov.in/nicgep/app",
        listing_url="https://wbtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    MAHARASHTRA = PortalConfig(
        name="Maharashtra eProcurement",
        state_name="Maharashtra",
        portal_type="GePNIC",
        base_url="https://mahatenders.gov.in/nicgep/app",
        home_url="https://mahatenders.gov.in/nicgep/app",
        listing_url="https://mahatenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    DELHI = PortalConfig(
        name="Delhi eProcurement",
        state_name="Delhi",
        portal_type="GePNIC",
        base_url="https://govtprocurement.delhi.gov.in/nicgep/app",
        home_url="https://govtprocurement.delhi.gov.in/nicgep/app",
        listing_url="https://govtprocurement.delhi.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    ASSAM = PortalConfig(
        name="Assam eProcurement",
        state_name="Assam",
        portal_type="GePNIC",
        base_url="https://assamtenders.gov.in/nicgep/app",
        home_url="https://assamtenders.gov.in/nicgep/app",
        listing_url="https://assamtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    BIHAR = PortalConfig(
        name="Bihar eProcurement",
        state_name="Bihar",
        portal_type="GePNIC",
        base_url="https://eproc2.bihar.gov.in/nicgep/app",
        home_url="https://eproc2.bihar.gov.in/nicgep/app",
        listing_url="https://eproc2.bihar.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    KERALA = PortalConfig(
        name="Kerala eProcurement",
        state_name="Kerala",
        portal_type="GePNIC",
        base_url="https://etenders.kerala.gov.in/nicgep/app",
        home_url="https://etenders.kerala.gov.in/nicgep/app",
        listing_url="https://etenders.kerala.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    ODISHA = PortalConfig(
        name="Odisha eProcurement",
        state_name="Odisha",
        portal_type="GePNIC",
        base_url="https://tendersodisha.gov.in/nicgep/app",
        home_url="https://tendersodisha.gov.in/nicgep/app",
        listing_url="https://tendersodisha.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    CHHATTISGARH = PortalConfig(
        name="Chhattisgarh eProcurement",
        state_name="Chhattisgarh",
        portal_type="GePNIC",
        base_url="https://eproc.cgstate.gov.in/nicgep/app",
        home_url="https://eproc.cgstate.gov.in/nicgep/app",
        listing_url="https://eproc.cgstate.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    JHARKHAND = PortalConfig(
        name="Jharkhand eProcurement",
        state_name="Jharkhand",
        portal_type="GePNIC",
        base_url="https://jharkhandtenders.gov.in/nicgep/app",
        home_url="https://jharkhandtenders.gov.in/nicgep/app",
        listing_url="https://jharkhandtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    HIMACHAL_PRADESH = PortalConfig(
        name="Himachal Pradesh eProcurement",
        state_name="Himachal Pradesh",
        portal_type="GePNIC",
        base_url="https://hptenders.gov.in/nicgep/app",
        home_url="https://hptenders.gov.in/nicgep/app",
        listing_url="https://hptenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    JAMMU_KASHMIR = PortalConfig(
        name="Jammu & Kashmir eProcurement",
        state_name="Jammu & Kashmir",
        portal_type="GePNIC",
        base_url="https://jktenders.gov.in/nicgep/app",
        home_url="https://jktenders.gov.in/nicgep/app",
        listing_url="https://jktenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    GOA = PortalConfig(
        name="Goa eProcurement",
        state_name="Goa",
        portal_type="GePNIC",
        base_url="https://etender.goa.gov.in/nicgep/app",
        home_url="https://etender.goa.gov.in/nicgep/app",
        listing_url="https://etender.goa.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    ARUNACHAL_PRADESH = PortalConfig(
        name="Arunachal Pradesh eProcurement",
        state_name="Arunachal Pradesh",
        portal_type="GePNIC",
        base_url="https://arunachaltenders.gov.in/nicgep/app",
        home_url="https://arunachaltenders.gov.in/nicgep/app",
        listing_url="https://arunachaltenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    TAMIL_NADU = PortalConfig(
        name="Tamil Nadu eProcurement",
        state_name="Tamil Nadu",
        portal_type="GePNIC",
        base_url="https://tntenders.gov.in/nicgep/app",
        home_url="https://tntenders.gov.in/nicgep/app",
        listing_url="https://tntenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    PUNJAB = PortalConfig(
        name="Punjab eProcurement",
        state_name="Punjab",
        portal_type="GePNIC",
        base_url="https://eproc.punjab.gov.in/nicgep/app",
        home_url="https://eproc.punjab.gov.in/nicgep/app",
        listing_url="https://eproc.punjab.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    UTTARAKHAND = PortalConfig(
        name="Uttarakhand eProcurement",
        state_name="Uttarakhand",
        portal_type="GePNIC",
        base_url="https://uktenders.gov.in/nicgep/app",
        home_url="https://uktenders.gov.in/nicgep/app",
        listing_url="https://uktenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    SIKKIM = PortalConfig(
        name="Sikkim eProcurement",
        state_name="Sikkim",
        portal_type="GePNIC",
        base_url="https://sikkimtenders.gov.in/nicgep/app",
        home_url="https://sikkimtenders.gov.in/nicgep/app",
        listing_url="https://sikkimtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    TRIPURA = PortalConfig(
        name="Tripura eProcurement",
        state_name="Tripura",
        portal_type="GePNIC",
        base_url="https://tripuratenders.gov.in/nicgep/app",
        home_url="https://tripuratenders.gov.in/nicgep/app",
        listing_url="https://tripuratenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    MEGHALAYA = PortalConfig(
        name="Meghalaya eProcurement",
        state_name="Meghalaya",
        portal_type="GePNIC",
        base_url="https://meghtenders.gov.in/nicgep/app",
        home_url="https://meghtenders.gov.in/nicgep/app",
        listing_url="https://meghtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    MANIPUR = PortalConfig(
        name="Manipur eProcurement",
        state_name="Manipur",
        portal_type="GePNIC",
        base_url="https://manipurtenders.gov.in/nicgep/app",
        home_url="https://manipurtenders.gov.in/nicgep/app",
        listing_url="https://manipurtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    MIZORAM = PortalConfig(
        name="Mizoram eProcurement",
        state_name="Mizoram",
        portal_type="GePNIC",
        base_url="https://mizotenders.gov.in/nicgep/app",
        home_url="https://mizotenders.gov.in/nicgep/app",
        listing_url="https://mizotenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    NAGALAND = PortalConfig(
        name="Nagaland eProcurement",
        state_name="Nagaland",
        portal_type="GePNIC",
        base_url="https://nagalandtenders.gov.in/nicgep/app",
        home_url="https://nagalandtenders.gov.in/nicgep/app",
        listing_url="https://nagalandtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    PUDUCHERRY = PortalConfig(
        name="Puducherry eProcurement",
        state_name="Puducherry",
        portal_type="GePNIC",
        base_url="https://pudutenders.gov.in/nicgep/app",
        home_url="https://pudutenders.gov.in/nicgep/app",
        listing_url="https://pudutenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    CHANDIGARH = PortalConfig(
        name="Chandigarh eProcurement",
        state_name="Chandigarh",
        portal_type="GePNIC",
        base_url="https://etenders.chd.nic.in/nicgep/app",
        home_url="https://etenders.chd.nic.in/nicgep/app",
        listing_url="https://etenders.chd.nic.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    LADAKH = PortalConfig(
        name="Ladakh eProcurement",
        state_name="Ladakh",
        portal_type="GePNIC",
        base_url="https://ladakhtenders.gov.in/nicgep/app",
        home_url="https://ladakhtenders.gov.in/nicgep/app",
        listing_url="https://ladakhtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    ANDAMAN_NICOBAR = PortalConfig(
        name="Andaman & Nicobar eProcurement",
        state_name="Andaman & Nicobar",
        portal_type="GePNIC",
        base_url="https://andamantenders.gov.in/nicgep/app",
        home_url="https://andamantenders.gov.in/nicgep/app",
        listing_url="https://andamantenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    LAKSHADWEEP = PortalConfig(
        name="Lakshadweep eProcurement",
        state_name="Lakshadweep",
        portal_type="GePNIC",
        base_url="https://lakshadweeptenders.gov.in/nicgep/app",
        home_url="https://lakshadweeptenders.gov.in/nicgep/app",
        listing_url="https://lakshadweeptenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )

    DADRA_NAGAR_HAVELI = PortalConfig(
        name="Dadra & Nagar Haveli eProcurement",
        state_name="Dadra & Nagar Haveli",
        portal_type="GePNIC",
        base_url="https://dnhtenders.gov.in/nicgep/app",
        home_url="https://dnhtenders.gov.in/nicgep/app",
        listing_url="https://dnhtenders.gov.in/nicgep/app?page=FrontEndTendersByDate&service=page",
        date_formats=[DateFormat.GEP_STANDARD, DateFormat.SLASH_DMY],
        selectors=PortalSelector(
            table_class="list_table",
            columns={"published_date": 1, "closing_date": 2, "tender_id": 3, "title": 4, "department": 5}
        ),
        max_requests_per_minute=15,
    )
    
    # Registry of all portals
    PORTALS = {
        "rajasthan": RAJASTHAN,
        "haryana": HARYANA,
        "gujarat": GUJARAT,
        "india": INDIA_CENTRAL,
        "india_central": INDIA_CENTRAL,
        "uttar_pradesh": UTTAR_PRADESH,
        "madhya_pradesh": MADHYA_PRADESH,
        "west_bengal": WEST_BENGAL,
        "maharashtra": MAHARASHTRA,
        "delhi": DELHI,
        "assam": ASSAM,
        "bihar": BIHAR,
        "kerala": KERALA,
        "odisha": ODISHA,
        "chhattisgarh": CHHATTISGARH,
        "jharkhand": JHARKHAND,
        "himachal_pradesh": HIMACHAL_PRADESH,
        "jammu_kashmir": JAMMU_KASHMIR,
        "goa": GOA,
        "arunachal_pradesh": ARUNACHAL_PRADESH,
        "tamil_nadu": TAMIL_NADU,
        "punjab": PUNJAB,
        "uttarakhand": UTTARAKHAND,
        "sikkim": SIKKIM,
        "tripura": TRIPURA,
        "meghalaya": MEGHALAYA,
        "manipur": MANIPUR,
        "mizoram": MIZORAM,
        "nagaland": NAGALAND,
        "puducherry": PUDUCHERRY,
        "chandigarh": CHANDIGARH,
        "ladakh": LADAKH,
        "andaman_nicobar": ANDAMAN_NICOBAR,
        "lakshadweep": LAKSHADWEEP,
        "dadra_nagar_haveli": DADRA_NAGAR_HAVELI,
    }
    
    @classmethod
    def get_portal(cls, name: str) -> Optional[PortalConfig]:
        """Get portal configuration by name."""
        return cls.PORTALS.get(name.lower())
    
    @classmethod
    def get_all_portals(cls) -> List[PortalConfig]:
        """Get all portal configurations."""
        # Return unique portals (avoid duplicates like india and india_central)
        seen = set()
        result = []
        for config in cls.PORTALS.values():
            if config.name not in seen:
                result.append(config)
                seen.add(config.name)
        return result
    
    @classmethod
    def list_portal_names(cls) -> List[str]:
        """List all available portal names."""
        return list(cls.PORTALS.keys())


# Convenience access to configurations
PORTAL_CONFIGS = PortalRegistry.PORTALS

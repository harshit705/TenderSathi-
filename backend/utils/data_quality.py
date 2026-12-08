from __future__ import annotations
"""
data_quality.py - Data validation and quality checks.
"""
from typing import TYPE_CHECKING, Dict, List
import re
from logger import setup_logger

if TYPE_CHECKING:
    from models import TenderData

logger = setup_logger("TenderSystem.DataQuality")


class DataQualityChecker:
    """Checks data quality and identifies issues."""
    
    # Minimum title length
    MIN_TITLE_LENGTH = 5
    
    # Valid tender value range (in INR)
    MIN_TENDER_VALUE = 0
    MAX_TENDER_VALUE = 1_000_000_000_000  # 1 trillion
    
    # TLD patterns for URLs
    URL_PATTERN = re.compile(
        r'https?://(?:www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_\+.~#?&/=]*)'
    )
    
    @classmethod
    def validate_tender(cls, tender: TenderData) -> tuple[bool, List[str]]:
        """
        Validate a tender object and return (is_valid, list_of_issues).
        """
        issues = []
        
        # Check tender_id
        if not tender.tender_id or len(tender.tender_id.strip()) == 0:
            issues.append("Empty tender_id")
        elif len(tender.tender_id) > 200:
            issues.append(f"Tender ID too long: {len(tender.tender_id)} chars")
        
        # Check title
        if len(tender.title) < cls.MIN_TITLE_LENGTH:
            issues.append(f"Title too short: '{tender.title}'")
        elif len(tender.title) > 500:
            issues.append(f"Title too long: {len(tender.title)} chars")
        
        # Check department/organisation
        if not tender.department or len(tender.department.strip()) == 0:
            issues.append("Empty department")
        
        # Check dates
        if tender.publish_date > tender.closing_date:
            issues.append(f"Published date ({tender.publish_date}) after closing ({tender.closing_date})")
        
        # Check tender value
        if tender.tender_value is not None:
            if tender.tender_value < cls.MIN_TENDER_VALUE:
                issues.append(f"Negative tender value: {tender.tender_value}")
            elif tender.tender_value > cls.MAX_TENDER_VALUE:
                issues.append(f"Unrealistic tender value: {tender.tender_value}")
        
        # Check document link if provided
        if tender.details_link:
            if not cls.URL_PATTERN.match(tender.details_link):
                issues.append(f"Invalid details link format: {tender.details_link}")
        
        # Check source website
        if not tender.source_website or not cls.URL_PATTERN.match(tender.source_website):
            issues.append(f"Invalid source website: {tender.source_website}")
        
        # Check state name
        if not tender.state or len(tender.state.strip()) == 0:
            issues.append("Empty state")
        
        is_valid = len(issues) == 0
        return is_valid, issues
    
    @classmethod
    def generate_report(cls, tenders: List[TenderData]) -> Dict:
        """Generate quality report for a list of tenders."""
        report = {
            "total_tenders": len(tenders),
            "valid_tenders": 0,
            "invalid_tenders": 0,
            "quality_issues": {},
            "issue_distribution": {},
        }
        
        for tender in tenders:
            is_valid, issues = cls.validate_tender(tender)
            
            if is_valid:
                report["valid_tenders"] += 1
            else:
                report["invalid_tenders"] += 1
                for issue in issues:
                    # Extract issue type
                    issue_type = issue.split(":")[0].strip()
                    if issue_type not in report["issue_distribution"]:
                        report["issue_distribution"][issue_type] = 0
                    report["issue_distribution"][issue_type] += 1
                    
                    if tender.tender_id not in report["quality_issues"]:
                        report["quality_issues"][tender.tender_id] = []
                    report["quality_issues"][tender.tender_id].append(issue)
        
        report["quality_score"] = (
            (report["valid_tenders"] / len(tenders) * 100)
            if len(tenders) > 0 else 0
        )
        
        return report


class DuplicateDetector:
    """Detects potential duplicate tenders."""
    
    @staticmethod
    def content_hash(tender: TenderData) -> str:
        """Generate hash for tender content (ignores IDs)."""
        import hashlib
        content = f"{tender.title}|{tender.department}|{tender.publish_date}|{tender.tender_value}"
        return hashlib.md5(content.encode()).hexdigest()
    
    @staticmethod
    def find_potential_duplicates(tenders: List[TenderData]) -> List[List[TenderData]]:
        """Find tenders that might be duplicates based on content similarity."""
        from collections import defaultdict
        
        content_groups = defaultdict(list)
        
        for tender in tenders:
            content_hash = DuplicateDetector.content_hash(tender)
            content_groups[content_hash].append(tender)
        
        # Return groups with duplicates (size > 1)
        return [group for group in content_groups.values() if len(group) > 1]
    
    @staticmethod
    def similarity_score(tender1: TenderData, tender2: TenderData) -> float:
        """
        Calculate similarity between two tenders (0-1).
        Used for fuzzy duplicate detection.
        """
        from difflib import SequenceMatcher
        
        title_similarity = SequenceMatcher(None, tender1.title, tender2.title).ratio()
        
        # If titles are very similar and dates are close, likely duplicate
        date_diff = abs((tender1.publish_date - tender2.publish_date).days)
        date_factor = 1.0 if date_diff <= 1 else 0.5
        
        return title_similarity * date_factor


class HealthChecker:
    """System health checks."""
    
    @staticmethod
    def check_database_health(db_manager) -> Dict:
        """Check database health and return status."""
        try:
            # Try to query basic stats
            with db_manager._connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT COUNT(*) FROM tenders")
                total_records = cursor.fetchone()[0]
                
                cursor.execute("SELECT MAX(last_updated) FROM tenders")
                last_update = cursor.fetchone()[0]
            
            return {
                "status": "healthy",
                "total_records": total_records,
                "last_update": last_update,
            }
        except Exception as e:
            logger.error(f"Database health check failed: {e}")
            return {
                "status": "unhealthy",
                "error": str(e),
            }
    
    @staticmethod
    def check_data_freshness(db_manager, hours_threshold: int = 24) -> Dict:
        """Check if data is recent enough."""
        try:
            with db_manager._connection() as conn:
                cursor = conn.cursor()
                if db_manager.db_type == "postgresql":
                    cursor.execute(
                        "SELECT COUNT(*) FROM tenders WHERE last_updated > NOW() - (%s || ' hours')::INTERVAL",
                        (str(hours_threshold),)
                    )
                else:
                    cursor.execute(
                        "SELECT COUNT(*) FROM tenders WHERE last_updated > datetime('now', '-' || ? || ' hours')",
                        (hours_threshold,)
                    )
                recent_records = cursor.fetchone()[0]
                
                cursor.execute("SELECT COUNT(*) FROM tenders")
                total_records = cursor.fetchone()[0]
            
            freshness_percentage = (recent_records / total_records * 100) if total_records > 0 else 0
            
            return {
                "status": "fresh" if freshness_percentage > 50 else "stale",
                "recent_records": recent_records,
                "total_records": total_records,
                "freshness_percentage": freshness_percentage,
                "threshold_hours": hours_threshold,
            }
        except Exception as e:
            logger.error(f"Freshness check failed: {e}")
            return {
                "status": "error",
                "error": str(e),
            }

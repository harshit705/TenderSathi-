"""
metrics.py - Performance metrics and monitoring for the extraction system.
"""
from dataclasses import dataclass
from typing import Dict, List, Optional
from datetime import datetime, timedelta
from enum import Enum
import json
from pathlib import Path
from logger import setup_logger

logger = setup_logger("TenderSystem.Metrics")


class ScrapeStatus(str, Enum):
    """Status of a scrape execution."""
    SUCCESS = "success"
    PARTIAL = "partial"
    FAILED = "failed"
    SKIPPED = "skipped"


@dataclass
class ScraperMetrics:
    """Metrics for a single scraper execution."""
    portal_name: str
    status: ScrapeStatus
    start_time: datetime
    end_time: Optional[datetime] = None
    tenders_found: int = 0
    tenders_valid: int = 0
    tenders_added: int = 0
    tenders_updated: int = 0
    errors: int = 0
    warnings: int = 0
    error_messages: List[str] = None
    pages_processed: int = 0
    duration_seconds: float = 0.0
    
    def __post_init__(self):
        if self.error_messages is None:
            self.error_messages = []
        if self.end_time:
            self.duration_seconds = (self.end_time - self.start_time).total_seconds()
    
    def finalize(self):
        """Mark as complete and calculate final metrics."""
        if not self.end_time:
            self.end_time = datetime.now()
            self.duration_seconds = (self.end_time - self.start_time).total_seconds()
    
    def add_error(self, message: str):
        """Add error message."""
        self.errors += 1
        self.error_messages.append(message)
    
    def add_warning(self):
        """Increment warning count."""
        self.warnings += 1
    
    def get_success_rate(self) -> float:
        """Calculate success rate percentage."""
        if self.tenders_found == 0:
            return 0.0
        return (self.tenders_valid / self.tenders_found) * 100


@dataclass
class ExecutionMetrics:
    """Overall metrics for a complete execution run."""
    run_id: str
    start_time: datetime
    end_time: Optional[datetime] = None
    total_portals: int = 0
    successful_scrapers: int = 0
    partial_scrapers: int = 0
    failed_scrapers: int = 0
    total_tenders_found: int = 0
    total_tenders_valid: int = 0
    total_tenders_added: int = 0
    total_tenders_updated: int = 0
    total_errors: int = 0
    total_warnings: int = 0
    scrapers: List[ScraperMetrics] = None
    duration_seconds: float = 0.0
    
    def __post_init__(self):
        if self.scrapers is None:
            self.scrapers = []
    
    def add_scraper_metrics(self, metrics: ScraperMetrics):
        """Add metrics for a scraper."""
        self.scrapers.append(metrics)
        
        # Update aggregate counts
        self.total_portals += 1
        if metrics.status == ScrapeStatus.SUCCESS:
            self.successful_scrapers += 1
        elif metrics.status == ScrapeStatus.PARTIAL:
            self.partial_scrapers += 1
        else:
            self.failed_scrapers += 1
        
        self.total_tenders_found += metrics.tenders_found
        self.total_tenders_valid += metrics.tenders_valid
        self.total_tenders_added += metrics.tenders_added
        self.total_tenders_updated += metrics.tenders_updated
        self.total_errors += metrics.errors
        self.total_warnings += metrics.warnings
    
    def finalize(self):
        """Finalize execution metrics."""
        if not self.end_time:
            self.end_time = datetime.now()
        self.duration_seconds = (self.end_time - self.start_time).total_seconds()
    
    def get_overall_success_rate(self) -> float:
        """Calculate overall success rate."""
        if self.total_portals == 0:
            return 0.0
        return (self.successful_scrapers / self.total_portals) * 100
    
    def get_data_quality_score(self) -> float:
        """Calculate data quality score (0-100)."""
        if self.total_tenders_found == 0:
            return 0.0
        return (self.total_tenders_valid / self.total_tenders_found) * 100
    
    def to_dict(self) -> Dict:
        """Convert to dictionary for JSON serialization."""
        return {
            "run_id": self.run_id,
            "start_time": self.start_time.isoformat(),
            "end_time": self.end_time.isoformat() if self.end_time else None,
            "duration_seconds": self.duration_seconds,
            "summary": {
                "total_portals": self.total_portals,
                "successful": self.successful_scrapers,
                "partial": self.partial_scrapers,
                "failed": self.failed_scrapers,
                "overall_success_rate": self.get_overall_success_rate(),
            },
            "data_collection": {
                "tenders_found": self.total_tenders_found,
                "tenders_valid": self.total_tenders_valid,
                "tenders_added": self.total_tenders_added,
                "tenders_updated": self.total_tenders_updated,
                "data_quality_score": self.get_data_quality_score(),
            },
            "errors_warnings": {
                "total_errors": self.total_errors,
                "total_warnings": self.total_warnings,
            },
            "portal_details": [
                {
                    "portal": s.portal_name,
                    "status": s.status.value,
                    "tenders": {
                        "found": s.tenders_found,
                        "valid": s.tenders_valid,
                        "added": s.tenders_added,
                        "updated": s.tenders_updated,
                    },
                    "pages": s.pages_processed,
                    "duration_seconds": s.duration_seconds,
                    "errors": s.errors,
                    "warnings": s.warnings,
                }
                for s in self.scrapers
            ]
        }


class MetricsCollector:
    """Collects and persists metrics from system execution."""
    
    def __init__(self, metrics_dir: Path):
        self.metrics_dir = metrics_dir
        self.metrics_dir.mkdir(parents=True, exist_ok=True)
    
    def save_execution_metrics(self, metrics: ExecutionMetrics):
        """Save execution metrics to JSON file."""
        metrics.finalize()
        
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = self.metrics_dir / f"metrics_{timestamp}.json"
        
        try:
            with open(filename, 'w', encoding='utf-8') as f:
                json.dump(metrics.to_dict(), f, indent=2)
            logger.info(f"Metrics saved to {filename}")
        except Exception as e:
            logger.error(f"Failed to save metrics: {e}")
    
    def get_last_metrics(self) -> Optional[ExecutionMetrics]:
        """Retrieve the most recent execution metrics."""
        metrics_files = sorted(self.metrics_dir.glob("metrics_*.json"), reverse=True)
        if not metrics_files:
            return None
        
        try:
            with open(metrics_files[0], 'r', encoding='utf-8') as f:
                data = json.load(f)
            logger.info(f"Loaded latest metrics from {metrics_files[0]}")
            return data
        except Exception as e:
            logger.error(f"Failed to load metrics: {e}")
            return None
    
    def get_statistics_summary(self, days: int = 7) -> Dict:
        """Get summary statistics for past N days."""
        cutoff_time = datetime.now() - timedelta(days=days)
        metrics_files = self.metrics_dir.glob("metrics_*.json")
        
        total_runs = 0
        successful_runs = 0
        total_tenders = 0
        
        for mfile in metrics_files:
            try:
                # Extract timestamp from filename
                ts_str = mfile.stem.replace("metrics_", "")
                file_time = datetime.strptime(ts_str, "%Y%m%d_%H%M%S")
                
                if file_time < cutoff_time:
                    continue
                
                with open(mfile, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                
                total_runs += 1
                if data['summary']['overall_success_rate'] >= 80:
                    successful_runs += 1
                total_tenders += data['data_collection']['tenders_found']
            
            except Exception as e:
                logger.warning(f"Could not process metrics file {mfile}: {e}")
        
        return {
            "period_days": days,
            "total_runs": total_runs,
            "successful_runs": successful_runs,
            "success_rate": (successful_runs / total_runs * 100) if total_runs > 0 else 0,
            "total_tenders_collected": total_tenders,
        }

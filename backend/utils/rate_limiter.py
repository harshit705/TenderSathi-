"""
rate_limiter.py - Rate limiting to respect portal quotas and prevent blocking.
"""
import time
from typing import Dict
from datetime import datetime, timedelta
from logger import setup_logger

logger = setup_logger("TenderSystem.RateLimiter")


class RateLimiter:
    """
    Token bucket algorithm for rate limiting requests per portal/domain.
    Prevents overwhelming target portals with requests.
    """
    
    def __init__(self, max_requests: int = 10, time_window: int = 60):
        """
        Args:
            max_requests: Maximum requests allowed in time window
            time_window: Time window in seconds
        """
        self.max_requests = max_requests
        self.time_window = time_window
        self.requests: Dict[str, list] = {}  # domain -> list of request timestamps

    def is_allowed(self, domain: str) -> bool:
        """Check if request is allowed for domain."""
        now = datetime.now()
        cutoff_time = now - timedelta(seconds=self.time_window)
        
        if domain not in self.requests:
            self.requests[domain] = []
        
        # Remove old timestamps outside the window
        self.requests[domain] = [
            ts for ts in self.requests[domain]
            if ts > cutoff_time
        ]
        
        return len(self.requests[domain]) < self.max_requests

    def wait_if_needed(self, domain: str) -> float:
        """
        Wait if rate limit would be exceeded.
        Returns wait time in seconds (0 if no wait needed).
        """
        if not self.is_allowed(domain):
            # Find the oldest request and calculate wait time
            oldest_request = min(self.requests[domain])
            wait_time = (oldest_request + timedelta(seconds=self.time_window) - datetime.now()).total_seconds()
            wait_time = max(0, wait_time + 0.1)  # Small buffer
            
            logger.info(f"Rate limit reached for {domain}. Waiting {wait_time:.2f}s")
            time.sleep(wait_time)
            
            return wait_time
        
        return 0.0

    def record_request(self, domain: str):
        """Record a request for domain."""
        if domain not in self.requests:
            self.requests[domain] = []
        self.requests[domain].append(datetime.now())

    def get_current_load(self, domain: str) -> tuple:
        """Get current request count and capacity for domain."""
        now = datetime.now()
        cutoff_time = now - timedelta(seconds=self.time_window)
        
        if domain not in self.requests:
            return 0, self.max_requests
        
        # Clean up old requests
        active_requests = [
            ts for ts in self.requests[domain]
            if ts > cutoff_time
        ]
        
        return len(active_requests), self.max_requests


class PortalRateLimitConfig:
    """Configuration for rate limits per portal."""
    
    # Portal-specific rate limits (requests per minute)
    LIMITS = {
        "rajasthan": {"max_requests": 15, "time_window": 60},
        "haryana": {"max_requests": 15, "time_window": 60},
        "gujarat": {"max_requests": 10, "time_window": 60},  # More conservative
        "india_central": {"max_requests": 20, "time_window": 60},
        "default": {"max_requests": 10, "time_window": 60},
    }
    
    @classmethod
    def get_config(cls, portal_name: str) -> Dict:
        """Get rate limit config for portal."""
        return cls.LIMITS.get(portal_name.lower(), cls.LIMITS["default"])


def create_rate_limiter_for_portal(portal_name: str) -> RateLimiter:
    """Factory function to create rate limiter with portal-specific settings."""
    config = PortalRateLimitConfig.get_config(portal_name)
    return RateLimiter(
        max_requests=config["max_requests"],
        time_window=config["time_window"]
    )

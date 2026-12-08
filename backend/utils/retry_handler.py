"""
retry_handler.py - Resilient retry mechanism with exponential backoff and circuit breaker.
"""
import time
from functools import wraps
from typing import Callable, TypeVar, Any, Optional
from datetime import datetime
from logger import setup_logger

logger = setup_logger("TenderSystem.RetryHandler")

F = TypeVar('F', bound=Callable[..., Any])


class CircuitBreaker:
    """
    Circuit breaker pattern to prevent cascading failures.
    Fails fast when a threshold of failures is reached.
    """
    
    def __init__(self, failure_threshold: int = 5, recovery_timeout: int = 300):
        """
        Args:
            failure_threshold: Number of failures before opening circuit
            recovery_timeout: Seconds before attempting recovery
        """
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.failure_count = 0
        self.last_failure_time: Optional[datetime] = None
        self.state = "CLOSED"  # CLOSED, OPEN, HALF_OPEN

    def record_success(self):
        """Record successful call, reset failure count."""
        self.failure_count = 0
        self.state = "CLOSED"

    def record_failure(self):
        """Record failed call."""
        self.failure_count += 1
        self.last_failure_time = datetime.now()
        if self.failure_count >= self.failure_threshold:
            self.state = "OPEN"

    def can_attempt(self) -> bool:
        """Check if call can be attempted."""
        if self.state == "CLOSED":
            return True
        
        if self.state == "OPEN":
            if (datetime.now() - self.last_failure_time).total_seconds() > self.recovery_timeout:
                self.state = "HALF_OPEN"
                logger.info("Circuit breaker entering HALF_OPEN state")
                return True
            return False
        
        return True  # HALF_OPEN

    def is_open(self) -> bool:
        """Check if circuit is open."""
        return self.state == "OPEN"


def retry_with_backoff(
    max_attempts: int = 3,
    initial_delay: float = 1.0,
    backoff_factor: float = 2.0,
    max_delay: float = 60.0,
    exceptions: tuple = (Exception,),
    circuit_breaker: Optional[CircuitBreaker] = None
) -> Callable[[F], F]:
    """
    Decorator for retrying functions with exponential backoff.
    
    Args:
        max_attempts: Maximum number of retry attempts
        initial_delay: Initial delay in seconds
        backoff_factor: Multiplier for delay after each failure
        max_delay: Maximum delay cap in seconds
        exceptions: Tuple of exceptions to catch
        circuit_breaker: Optional CircuitBreaker instance
    """
    def decorator(func: F) -> F:
        @wraps(func)
        def wrapper(*args, **kwargs) -> Any:
            attempt = 0
            delay = initial_delay
            last_exception = None
            
            while attempt < max_attempts:
                try:
                    if circuit_breaker and not circuit_breaker.can_attempt():
                        raise RuntimeError(
                            f"Circuit breaker is OPEN for {func.__name__}. "
                            "Too many failures detected."
                        )
                    
                    result = func(*args, **kwargs)
                    
                    if circuit_breaker:
                        circuit_breaker.record_success()
                    
                    return result
                
                except exceptions as e:
                    last_exception = e
                    attempt += 1
                    
                    if circuit_breaker:
                        circuit_breaker.record_failure()
                    
                    if attempt < max_attempts:
                        logger.warning(
                            f"{func.__name__} failed (attempt {attempt}/{max_attempts}). "
                            f"Retrying in {delay:.2f}s. Error: {str(e)[:100]}"
                        )
                        time.sleep(delay)
                        delay = min(delay * backoff_factor, max_delay)
                    else:
                        logger.error(
                            f"{func.__name__} failed after {max_attempts} attempts. "
                            f"Final error: {str(e)}"
                        )
            
            raise last_exception or RuntimeError(
                f"{func.__name__} failed after {max_attempts} attempts"
            )
        
        return wrapper
    
    return decorator


class RetryConfig:
    """Configuration for retry behavior."""
    
    def __init__(
        self,
        max_attempts: int = 3,
        initial_delay: float = 1.0,
        backoff_factor: float = 2.0,
        max_delay: float = 60.0
    ):
        self.max_attempts = max_attempts
        self.initial_delay = initial_delay
        self.backoff_factor = backoff_factor
        self.max_delay = max_delay


def create_circuit_breaker_for_state(state_name: str) -> CircuitBreaker:
    """Factory function to create circuit breaker for a specific state."""
    return CircuitBreaker(failure_threshold=5, recovery_timeout=300)

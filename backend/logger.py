import os
import logging
import logging.handlers
from config import LOGS_DIR

class SafeRotatingFileHandler(logging.handlers.RotatingFileHandler):
    """
    A Windows-safe RotatingFileHandler that avoids failing with PermissionError
    if another process has the log file locked during rotation.
    """
    def doRollover(self):
        try:
            super().doRollover()
        except (PermissionError, OSError):
            # If the file is locked, ignore rollover and keep using the current file
            if self.stream is None:
                self.stream = self._open()

# Root logger setup
def _init_logging_system():
    os.makedirs(LOGS_DIR, exist_ok=True)
    formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    
    # Main logger
    main_logger = logging.getLogger("TenderSystem")
    main_logger.setLevel(logging.DEBUG)
    main_logger.handlers = []
    
    # General scraper log (general flow)
    scraper_handler = SafeRotatingFileHandler(
        LOGS_DIR / "scraper.log", maxBytes=5*1024*1024, backupCount=5, encoding='utf-8'
    )
    scraper_handler.setLevel(logging.INFO)
    scraper_handler.setFormatter(formatter)
    main_logger.addHandler(scraper_handler)
    
    # Error log (errors/warnings)
    error_handler = SafeRotatingFileHandler(
        LOGS_DIR / "error.log", maxBytes=5*1024*1024, backupCount=5, encoding='utf-8'
    )
    error_handler.setLevel(logging.WARNING)
    error_handler.setFormatter(formatter)
    main_logger.addHandler(error_handler)
    
    # Console (real-time terminal logging)
    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(formatter)
    main_logger.addHandler(console_handler)
    
    # Performance logger (execution timing log)
    perf_logger = logging.getLogger("TenderSystem.Performance")
    perf_logger.setLevel(logging.INFO)
    perf_logger.propagate = False
    perf_logger.handlers = []
    
    perf_handler = SafeRotatingFileHandler(
        LOGS_DIR / "execution_time.log", maxBytes=5*1024*1024, backupCount=5, encoding='utf-8'
    )
    perf_handler.setLevel(logging.INFO)
    perf_handler.setFormatter(logging.Formatter('%(asctime)s - %(message)s'))
    perf_logger.addHandler(perf_handler)
    
    perf_console = logging.StreamHandler()
    perf_console.setLevel(logging.INFO)
    perf_console.setFormatter(logging.Formatter('[PERF] %(asctime)s - %(message)s'))
    perf_logger.addHandler(perf_console)

_init_logging_system()

def setup_logger(name: str) -> logging.Logger:
    """Returns a logger with the requested name, ensuring it propagates to TenderSystem."""
    return logging.getLogger(name)

# Default logger for general use
logger = logging.getLogger("TenderSystem")
perf_logger = logging.getLogger("TenderSystem.Performance")

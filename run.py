"""
TenderSathi Backend Runner
Runs the backend scraper and API server from root directory
"""
import sys
import os
from pathlib import Path

# Add backend to Python path
backend_path = Path(__file__).parent / "backend"
sys.path.insert(0, str(backend_path))

if __name__ == "__main__":
    # Import and run main scraper
    from main import main
    main()

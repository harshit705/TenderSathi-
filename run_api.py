"""
TenderSathi API Server Runner
Runs the FastAPI server from root directory
"""
import sys
import os
from pathlib import Path

# Add backend to Python path
backend_path = Path(__file__).parent / "backend"
sys.path.insert(0, str(backend_path))

if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "app:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        reload_excludes=[
            "*.log",
            "logs/*",
            "backend/logs/*",
            "exports/*",
            "backend/exports/*",
            "metrics/*",
            "backend/metrics/*",
            "*.lock",
            "*.tmp",
            "pg_data/*",
            ".next/*",
            "__pycache__/*"
        ],
        app_dir=str(backend_path)
    )

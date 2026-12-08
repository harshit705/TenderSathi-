@echo off
:: run_scheduler.bat - Runs the scraper scheduler for the current project location.
set SCRIPT_DIR=%~dp0
cd /d "%SCRIPT_DIR%"

set PYTHON=%SCRIPT_DIR%.venv\Scripts\python.exe

if not exist "%PYTHON%" (
    echo ERROR: Python executable not found in virtual environment at %PYTHON%
    exit /b 1
)

cd backend
"%PYTHON%" scheduler.py

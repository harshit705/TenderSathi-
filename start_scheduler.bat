@echo off
:: start_scheduler.bat - Persistent console window to see live scheduler logs.
title Tender Auto-Scheduler (Every 4 Hours)

set SCRIPT_DIR=%~dp0
cd /d "%SCRIPT_DIR%"

echo ============================================
echo  Tender Extraction Scheduler
echo  Runs every 4 hours automatically
echo  Close this window to STOP the scheduler
echo ============================================
echo.

set PYTHON=%SCRIPT_DIR%.venv\Scripts\python.exe

if not exist "%PYTHON%" (
    echo ERROR: Python executable not found in virtual environment at %PYTHON%
    pause
    exit /b 1
)

echo Starting database if needed...
"%PYTHON%" scripts\start_db.py

cd backend
"%PYTHON%" scheduler.py
if %ERRORLEVEL% neq 0 (
    echo [%DATE% %TIME%] FATAL: Scheduler failed to start with exit code %ERRORLEVEL% >> logs\scheduler.log
    echo.
    echo FATAL: Scheduler failed to start. See backend\logs\scheduler.log for details.
    pause
)

@echo off
title Hospital System - Start Servers
setlocal

echo ============================================================
echo    HOSPITAL SYSTEM - START BACKEND + FRONTEND
echo ============================================================
echo.

:: 1. Start Backend using Maven Wrapper
echo [1/2] Starting Backend on port 8080...
start "Backend Server" cmd /k "cd /d f:\Hospital-Admission-System-main\backend && .\mvnw.cmd spring-boot:run"

:: Wait for backend to initialize
echo Waiting 15 seconds for backend to start...
timeout /t 15 /nobreak >nul

:: 2. Start Frontend using npm run dev
echo [2/2] Starting Frontend on port 5173...
start "Frontend Server" cmd /k "cd /d f:\Hospital-Admission-System-main\frontend && npm run dev"

:: Wait for frontend to start
echo Waiting 5 seconds for frontend to initialize...
timeout /t 5 /nobreak >nul

echo.
echo Opening Application...
:: Use the new HashRouter link
start "" "http://localhost:5173/#/unified-bill-dashboard"

echo.
echo ============================================================
echo  Servers are starting in separate windows.
echo.
echo  Access Points:
echo  1. Office Superintendent-2: http://localhost:5173/#/unified-bill-dashboard
echo  2. Bill Entry:      http://localhost:5173/#/bill-dashboard
echo  3. Company Master:  http://localhost:5173/#/company-master
echo ============================================================
echo.
echo DO NOT CLOSE THE NEW WINDOWS while using the app.
pause

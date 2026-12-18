@echo off
title Private Duo Chat Server
cd /d "%~dp0"
echo Stopping any previous server on port 3000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
echo.
echo Starting Private Duo Chat...
echo Keep this window open so the app and phone APK stay connected!
echo.
node server.js
pause

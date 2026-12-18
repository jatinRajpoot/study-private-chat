@echo off
title Study App - Live Server Launcher
cd /d "%~dp0"
echo Starting Node server on port 3000...
start "Study Server (Keep Open)" cmd /k "node server.js"
timeout /t 2 /nobreak >nul
echo Starting Public HTTPS Tunnel...
echo Copy the https://....lhr.life link shown in the tunnel window!
start "Study Public Link (Keep Open)" cmd /k "ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:3000 nokey@localhost.run"

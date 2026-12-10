@echo off
title Arcane Exchange - Card Market (CSV Database Server)
echo Starting Arcane Exchange Card Market on http://127.0.0.1:8765 ...
start "" "http://127.0.0.1:8765"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8765
pause

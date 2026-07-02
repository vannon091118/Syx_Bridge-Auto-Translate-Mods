@echo off
title Songs of Syx - AI Bridge

:: Ensure we run from the script's own directory
cd /d "%~dp0"

:: Node.js check — must be installed before we can do anything
where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [FEHLER] Node.js wurde nicht gefunden.
    echo Bitte installiere Node.js von https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Delegate everything to the cross-platform Node.js launcher
node start.js %*

:: If the launcher exited with an error, keep the window open
if %ERRORLEVEL% neq 0 pause
exit /b %ERRORLEVEL%

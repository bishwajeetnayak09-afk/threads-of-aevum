@echo off
setlocal
cd /d "%~dp0"
title Threads of Aevum

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is required to play locally, but was not found on this PC.
  echo Please install Node.js LTS from: https://nodejs.org/
  echo After installing Node.js, double-click this file again.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing game dependencies for first-time setup...
  call npm install
  if errorlevel 1 (
    echo.
    echo Setup failed. Make sure you have an internet connection for this first setup.
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo Preparing local game build...
  call npm run build
  if errorlevel 1 (
    echo.
    echo Build failed. See details above.
    pause
    exit /b 1
  )
)

echo.
echo Starting Threads of Aevum locally in your browser...
echo Keep this window open while playing, and close it when you are done.
echo.
call npm run preview -- --open
if errorlevel 1 (
  echo.
  echo Could not start the local game server.
  pause
)

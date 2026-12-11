@echo off
setlocal EnableExtensions

cd /d "%~dp0game"
title Cartographer Launcher

where node >nul 2>&1
if errorlevel 1 (
    echo [Cartographer] Node.js was not found in PATH.
    echo Please install Node.js ^(https://nodejs.org/^) and try again.
    echo.
    pause
    exit /b 1
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [Cartographer] npm was not found in PATH.
    echo Please reinstall Node.js ^(https://nodejs.org/^) and try again.
    echo.
    pause
    exit /b 1
)

set "FORCE_REBUILD=0"
if /I "%~1"=="--rebuild" set "FORCE_REBUILD=1"

if not exist "node_modules\electron\dist\electron.exe" (
    echo [Cartographer] Installing dependencies...
    call npm.cmd install
    if errorlevel 1 (
        echo.
        echo [Cartographer] Dependency installation failed.
        pause
        exit /b 1
    )
)

set "NEEDS_BUILD=0"
if "%FORCE_REBUILD%"=="1" set "NEEDS_BUILD=1"
if not exist "dist\index.html" set "NEEDS_BUILD=1"
if not exist "build\electron\main.js" set "NEEDS_BUILD=1"
if not exist "build\electron\preload.cjs" set "NEEDS_BUILD=1"

if "%NEEDS_BUILD%"=="1" (
    echo [Cartographer] Building desktop app...
    call npm.cmd run build
    if errorlevel 1 (
        echo.
        echo [Cartographer] Build failed.
        pause
        exit /b 1
    )
)

set "ELECTRON_RUN_AS_NODE="

if exist "node_modules\electron\dist\electron.exe" (
    echo [Cartographer] Launching Cartographer...
    start "" "node_modules\electron\dist\electron.exe" .
    exit /b 0
)

call npm.cmd start
if errorlevel 1 (
    echo.
    echo [Cartographer] Failed to launch Cartographer.
    pause
    exit /b 1
)

exit /b 0

@echo off
setlocal
cd /d "%~dp0"
node game\scripts\build-android-aab.mjs
if errorlevel 1 (
  echo.
  echo AAB build failed!
  pause
  exit /b 1
)
echo.
echo Output: %~dp0cartographer-release.aab
pause

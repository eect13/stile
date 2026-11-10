@echo off
setlocal EnableExtensions
cd /d "%~dp0."
cd /d "..\.."
if not exist "package.json" goto :noroots
where node >nul 2>nul
if errorlevel 1 goto :nonode
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
echo Stile - Windows NSIS
node scripts\deploy.mjs
if errorlevel 1 goto :fail
echo.
start "" explorer "%CD%\deploy\windows"
pause
exit /b 0
:noroots
echo ERROR: repo root not found
pause
exit /b 1
:nonode
echo Node.js required
pause
exit /b 1
:fail
echo Build failed
pause
exit /b 1

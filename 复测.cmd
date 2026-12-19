@echo off
setlocal
cd /d "%~dp0"
node verify09.cjs
if errorlevel 1 (
 if not defined TUNTUN_HEADLESS pause
 exit /b 1
)

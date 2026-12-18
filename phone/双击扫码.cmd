@echo off
chcp 65001 >nul
node "%~dp0E70-phone.cjs"
if errorlevel 1 pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Wingtip
node --disable-warning=ExperimentalWarning server.mjs --open
if errorlevel 1 pause

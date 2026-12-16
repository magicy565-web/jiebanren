@echo off
cd /d "%~dp0"
py -3 -m market.app
if errorlevel 1 echo Install dependencies first: py -3 -m pip install -r requirements-market.txt
pause

@echo off
setlocal
cd /d "%~dp0"
set "PY=%USERPROFILE%\AppData\Local\hermes\hermes-agent\venv\Scripts\python.exe"
if not exist "%PY%" set "PY=python"
"%PY%" -B "%~dp0webserver.py" --wifi
if errorlevel 1 pause
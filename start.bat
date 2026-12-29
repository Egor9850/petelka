@echo off
cd /d "%~dp0"
start "" http://localhost:4470/
python -m http.server 4470

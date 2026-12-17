@echo off
setlocal
cd /d "%~dp0"
title ExpenseIQ - local Streamlit server
echo ExpenseIQ ^| Local demo
echo.
if exist ".venv\Scripts\python.exe" goto install
py -3.12 -m venv .venv
if errorlevel 1 python -m venv .venv
if not exist ".venv\Scripts\python.exe" goto no_python
:install
if exist ".venv\expenseiq-installed.txt" (
  fc /b requirements.txt ".venv\expenseiq-installed.txt" >nul 2>&1
  if not errorlevel 1 goto launch
)
echo Installing dependencies. The first start requires internet access.
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto failed
copy /y requirements.txt ".venv\expenseiq-installed.txt" >nul
:launch
echo Starting ExpenseIQ at http://localhost:8501
echo Keep this window open. Press Ctrl+C to stop.
".venv\Scripts\python.exe" -m streamlit run streamlit_app.py --server.address=127.0.0.1 --server.headless=false --browser.gatherUsageStats=false --server.port=8501
if errorlevel 1 goto failed
exit /b 0
:no_python
echo Install 64-bit Python 3.12 from https://www.python.org/downloads/ and enable the Python launcher.
:failed
echo Check the message above and the troubleshooting section in README.md.
pause
exit /b 1

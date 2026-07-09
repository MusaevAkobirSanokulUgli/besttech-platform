@echo off
REM ============================================================
REM  TWINCORE - double-click to run.
REM  This window becomes the local web server; the browser opens
REM  automatically after a moment. Close this window (or press
REM  Ctrl+C) to stop the server.
REM  (index.html can't be opened directly - ES modules need http)
REM ============================================================
cd /d "%~dp0"
where python >nul 2>nul && (set "PY=python") || set "PY=%LOCALAPPDATA%\anaconda3\python.exe"
start "" /min cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:5174/"
echo.
echo   TWINCORE  ->  http://localhost:5174/
echo   Keep this window open. Close it (or Ctrl+C) to stop.
echo.
"%PY%" -m http.server 5174

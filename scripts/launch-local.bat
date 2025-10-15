@echo off
setlocal ENABLEDELAYEDEXPANSION

REM ------------------------------------------------------------
REM Real Smart English Studio - Single-Window Dev Launcher (Win)
REM - If a dev server is already running, just open the browser.
REM - Otherwise, start Vite in THIS window.
REM - A background PowerShell watcher opens the browser when ready.
REM ------------------------------------------------------------

REM Move to project root (this .bat assumed in /scripts)
pushd "%~dp0\.."

REM Choose a port:
REM - Set PORT before running to override:  set PORT=3000 && scripts\dev.bat
REM - Default = 5173 (Vite default). We also auto-detect if something already runs on 3000/5173.
if "%PORT%"=="" set "PORT=5173"

echo [dev.bat] Target PORT=%PORT%

where node >nul 2>nul || (echo [dev.bat] ERROR: Node.js not found in PATH & goto :end)
where npm  >nul 2>nul || (echo [dev.bat] ERROR: npm not found in PATH & goto :end)

REM If a server already runs on common ports, prefer that and exit.
for %%P in ( %PORT% 3000 5173 ) do (
  curl --silent --head --fail http://localhost:%%P/ >nul 2>nul
  if !ERRORLEVEL! EQU 0 (
    echo [dev.bat] Existing server detected on port %%P. Opening browser...
    start "" "http://localhost:%%P/"
    goto :end
  )
)

REM Optional: install deps on first run
if not exist "node_modules" (
  echo [dev.bat] node_modules not found. Installing dependencies...
  call npm i || (echo [dev.bat] ERROR: npm install failed & goto :end)
)

REM Spawn a background watcher to open the browser when server is ready.
REM Uses the chosen PORT. If می‌خواهی حتماً 3000 باشد: set PORT=3000 قبل اجرا.
for /f "usebackq delims=" %%A in (`powershell -NoProfile -Command "$p=$env:PORT; $u='http://localhost:'+ $p + '/'; for($i=0;$i -lt 120;$i++){ try{ (Invoke-WebRequest -UseBasicParsing -Uri $u -Method Head -TimeoutSec 1) > $null; Start-Process $u; break } catch{} Start-Sleep -Milliseconds 800 }"`) do (
  REM no-op
)

echo [dev.bat] Starting Vite dev server on PORT=%PORT% in THIS window...
echo [dev.bat] Tip: override port via  set PORT=3000 && scripts\dev.bat

REM If PORT is set, force vite to that port so detection matches.
REM If اسکریپت package.json خودت --port دارد، این سوییچ همان را override می‌کند.
call npm run dev -- --port %PORT%

:end
popd
endlocal

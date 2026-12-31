@echo off
setlocal
cd /d "%~dp0"
set PORT=4173
where node >nul 2>nul || goto :missing
if not exist "node_modules\express\package.json" call npm.cmd ci --ignore-scripts
if not exist "node_modules\express\package.json" goto :missing
if not exist "dist\index.html" call npm.cmd run build
if not exist "dist\index.html" goto :missing
node -e "fetch('http://localhost:4173/api/me',{signal:AbortSignal.timeout(1500)}).then(r=>r.json()).then(j=>process.exit(Array.isArray(j.items)?0:1)).catch(()=>process.exit(1))"
if errorlevel 1 goto :launch
start "" "http://localhost:4173/"
exit /b
:launch
echo SkinView - keep this window open while using the app.
start "" "http://localhost:4173/"
node server.mjs
if errorlevel 1 pause
exit /b
:missing
echo SkinView requires Node.js 24+ and npm. Check the installation and README.md.
pause

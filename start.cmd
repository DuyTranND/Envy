@echo off
rem Opens TwoTongues. Keep this window open while studying.
cd /d "%~dp0"
set "PATH=%~dp0.tools\node;%PATH%"
curl -s -o nul http://127.0.0.1:4173 && (start "" http://127.0.0.1:4173 & exit /b)
if not exist dist\index.html call npm run build
if not exist dist\index.html pause & exit /b 1
call npm start
pause

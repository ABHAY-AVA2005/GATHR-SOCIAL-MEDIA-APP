@echo off
rem Starts the local server and Vite, the tool that serves and builds the client app.
rem Separate terminal windows keep each development server's settings and output independent.
setlocal

set "ROOT=%~dp0"
set "API_URL=http://127.0.0.1:5000"

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Install Node.js and add npm to PATH.
  exit /b 1
)

if not exist "%ROOT%client\node_modules" (
  echo Client dependencies are missing. Run npm ci in the client folder first.
  exit /b 1
)

if exist "%ROOT%server\.env" (
  if exist "%ROOT%server\node_modules" (
    start "GATHR Server" /D "%ROOT%server" cmd /k "set PORT=5000&& set ORIGIN=http://127.0.0.1:3000&& npm start"
  ) else (
    echo Backend not started: server dependencies are missing. Run npm ci in the server folder.
  )
) else (
  echo Backend not started: create server\.env with the required DB and SECRET settings.
)

start "GATHR Client" /D "%ROOT%client" cmd /k "set REACT_APP_SERVER=%API_URL%&& npm start"

endlocal

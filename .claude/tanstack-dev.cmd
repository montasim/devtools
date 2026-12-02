@echo off
set "PATH=C:\Users\monta\AppData\Local\Author Software\nvm\installs\v24.22.2;%PATH%"
if "%PORT%"=="" set "PORT=3100"
cd /d "%~dp0..\apps\tanstack"
rem Secrets come from Infisical (the project linked in apps\tanstack\.infisical.json), not a .env file
infisical run -- node node_modules\vite\bin\vite.js dev --port %PORT% --strictPort

@echo off
rem Use the installed Node directly; the nvm shim wants v24.12.0, which isn't installed.
set "PATH=C:\Users\monta\AppData\Local\Author Software\nvm\installs\v24.22.2;%PATH%"
node node_modules\next\dist\bin\next dev

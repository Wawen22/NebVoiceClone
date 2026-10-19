@echo off
setlocal
if exist "%LOCALAPPDATA%\NEBVoiceConsole\dev\.env.local" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Trasferisci-NEB.ps1" -Azione Esporta -Archivio "%~dp0NEB-backup.nebbackup" -EnvFile "%LOCALAPPDATA%\NEBVoiceConsole\dev\.env.local"
) else (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Trasferisci-NEB.ps1" -Azione Esporta -Archivio "%~dp0NEB-backup.nebbackup"
)
if errorlevel 1 echo Operazione non completata. Leggi il messaggio sopra.
pause

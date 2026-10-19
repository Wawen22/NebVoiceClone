@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Trasferisci-NEB.ps1" -Azione Importa -Archivio "%~dp0NEB-backup.nebbackup"
if errorlevel 1 echo Operazione non completata. Leggi il messaggio sopra.
pause

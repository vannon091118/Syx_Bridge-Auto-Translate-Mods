@echo off
:: setup-cleanup-task.bat — One-click launcher for the PowerShell scheduled-task setup.
:: Requests Administrator privileges automatically via PowerShell.
:: NOTE: Uses Windows PowerShell 5.1 (powershell.exe). If you have PowerShell 7+
:: installed and prefer it, change "powershell" to "pwsh" below.

echo [SyxBridge] Registering weekly backup cleanup task...
echo.

powershell -Command "Start-Process powershell -ArgumentList '-ExecutionPolicy Bypass -File \"%~dp0setup-cleanup-task.ps1\" %*' -Verb runAs"

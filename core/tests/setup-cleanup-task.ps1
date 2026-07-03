#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Registers a Windows Scheduled Task that runs cleanup-bak.js weekly.

.DESCRIPTION
    Creates a scheduled task named "SyxBridge-WeeklyBakCleanup" that runs
    every Sunday at 03:00 local time. The task executes:
        node scripts/cleanup-bak.js "<modsPath>"

    The script auto-detects the Songs of Syx mods directory and the
    SyxBridge repository root.

.PARAMETER ModsPath
    Override the default Songs of Syx mods directory.

.PARAMETER RepoRoot
    Override the SyxBridge repository root (where scripts/cleanup-bak.js lives).

.PARAMETER DryRun
    If set, the task runs in --dry-run mode (no deletions).

.PARAMETER Unregister
    Removes the scheduled task instead of creating it.

.EXAMPLE
    .\scripts\setup-cleanup-task.ps1

.EXAMPLE
    .\scripts\setup-cleanup-task.ps1 -ModsPath "D:\Games\songsofsyx\mods"

.EXAMPLE
    .\scripts\setup-cleanup-task.ps1 -Unregister
#>
param(
    [string]$ModsPath,
    [string]$RepoRoot,
    [switch]$DryRun,
    [switch]$Unregister
)

$TaskName = 'SyxBridge-WeeklyBakCleanup'

# ── Unregister ───────────────────────────────────────────────────────────
if ($Unregister) {
    $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($existing) {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-Host "[OK] Scheduled task '$TaskName' removed." -ForegroundColor Green
    } else {
        Write-Host "[INFO] No task named '$TaskName' found." -ForegroundColor Yellow
    }
    exit 0
}

# ── Auto-detect paths ────────────────────────────────────────────────────
if (-not $RepoRoot) {
    $RepoRoot = Split-Path -Parent $PSScriptRoot
}
$RepoRoot = Resolve-Path $RepoRoot | Select-Object -ExpandProperty Path

if (-not $ModsPath) {
    $defaultMods = Join-Path $env:APPDATA 'songsofsyx' 'mods'
    if (Test-Path $defaultMods) {
        $ModsPath = $defaultMods
    } else {
        Write-Error "Could not auto-detect mods directory. Specify -ModsPath manually."
        exit 1
    }
}
$ModsPath = Resolve-Path $ModsPath | Select-Object -ExpandProperty Path

$CleanupScript = Join-Path $RepoRoot 'scripts' 'cleanup-bak.js'
if (-not (Test-Path $CleanupScript)) {
    Write-Error "cleanup-bak.js not found at: $CleanupScript"
    exit 1
}

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
$NodeExe = if ($NodeCmd) { $NodeCmd.Source } else { $null }
if (-not $NodeExe) {
    Write-Error "Node.js not found in PATH. Install Node.js first."
    exit 1
}

$ArgumentList = "`"$CleanupScript`" `"$ModsPath`""
if ($DryRun) {
    $ArgumentList += ' --dry-run'
    Write-Host "[INFO] Task will run in DRY-RUN mode." -ForegroundColor Cyan
}

# ── Create / Update task ─────────────────────────────────────────────────
$Action = New-ScheduledTaskAction -Execute $NodeExe -Argument $ArgumentList -WorkingDirectory $RepoRoot

# Weekly on Sunday at 03:00 local time
$Trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At '03:00'

# Run whether user is logged on or not; don't store password for local tasks
$Principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType S4U -RunLevel Highest

# Stop if running > 10 min; don't start on battery
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries:$false -DontStopIfGoingOnBatteries:$false -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -StartWhenAvailable

$Task = New-ScheduledTask -Action $Action -Trigger $Trigger -Principal $Principal -Settings $Settings

$existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($existing) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false | Out-Null
    Write-Host "[INFO] Existing task '$TaskName' replaced." -ForegroundColor Yellow
}

Register-ScheduledTask -TaskName $TaskName -InputObject $Task -Force | Out-Null

Write-Host ""
Write-Host "[OK] Scheduled task '$TaskName' registered." -ForegroundColor Green
Write-Host "     Node.exe:    $NodeExe"
Write-Host "     Script:      $CleanupScript"
Write-Host "     ModsPath:    $ModsPath"
Write-Host "     Schedule:    Every Sunday at 03:00"
Write-Host ""
Write-Host "     To test now:    schtasks /run /tn $TaskName"
Write-Host "     To remove:      .\scripts\setup-cleanup-task.ps1 -Unregister"

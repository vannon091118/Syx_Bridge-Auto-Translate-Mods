<#
  install.ps1 — SyxBridge Ein-Befehl-Setup (Windows)

  Erledigt in einem Befehl: Node.js-Check → git clone → npm install → erster Start.
  Der erste Start öffnet den interaktiven Einrichtungs-Assistenten (config-wizard
  + startup-wizard) und danach das Dashboard auf http://localhost:3000.

  Usage:
    powershell -ExecutionPolicy Bypass -File install.ps1
    powershell -ExecutionPolicy Bypass -File install.ps1 -TargetDir "D:\SyxBridge"

  (Linux/macOS-Pendant: install.sh — gleicher Flow.)
#>
param(
    [string]$TargetDir = "Syx_Bridge-Auto-Translate-Mods"
)

$ErrorActionPreference = "Stop"
$RepoUrl = "https://github.com/vannon091118/Syx_Bridge-Auto-Translate-Mods.git"

Write-Host "=================================================="
Write-Host "  SyxBridge - Ein-Befehl-Setup (Windows)"
Write-Host "=================================================="

# ── 1. Node.js-Check (v18+, identisch zu start.js) ─────────────────
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[FEHLER] Node.js wurde nicht gefunden."
    Write-Host "Bitte installiere Node.js v18+ von https://nodejs.org/"
    exit 1
}
$nodeVersion = (& node --version).Trim()
$nodeMajor = [int]((& node -p 'Number(process.versions.node.split(".")[0])').Trim())
if ($nodeMajor -lt 18) {
    Write-Host "[FEHLER] Node.js v18+ wird benötigt - gefunden: $nodeVersion"
    Write-Host "Bitte aktualisiere Node.js von https://nodejs.org/"
    exit 1
}
Write-Host "[OK] Node.js $nodeVersion"

# ── 2. git-Check + Clone ────────────────────────────────────────────
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "[FEHLER] git wurde nicht gefunden. Bitte installiere git von https://git-scm.com/"
    exit 1
}

if (Test-Path (Join-Path $TargetDir ".git")) {
    Write-Host "[INFO] Repo existiert bereits: $TargetDir (überspringe Clone)"
    Set-Location $TargetDir
} elseif (Test-Path $TargetDir) {
    Write-Host "[FEHLER] $TargetDir existiert bereits, ist aber kein gültiges Repo (kein .git)."
    Write-Host "Bitte entferne den unvollständigen Ordner und starte erneut:"
    Write-Host "  Remove-Item -Recurse -Force '$TargetDir'"
    exit 1
} else {
    Write-Host "[INFO] Klone $RepoUrl"
    git clone $RepoUrl $TargetDir
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Set-Location $TargetDir
}

# ── 3. Abhängigkeiten ────────────────────────────────────────────────
# Root-package.json "prepare": "cd core && npm install" installiert core/ automatisch.
Write-Host "[INFO] Installiere Abhängigkeiten (npm install)..."
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# ── 4. Erster Start ──────────────────────────────────────────────────
Write-Host ""
Write-Host "[INFO] Erster Start - Einrichtungs-Assistent startet..."
Write-Host "      (Dashboard danach auf http://localhost:3000)"
Write-Host ""
npm start
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

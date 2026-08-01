#!/usr/bin/env bash
#
# install.sh — SyxBridge Ein-Befehl-Setup (Linux/macOS)
#
# Erledigt in einem Befehl: Node.js-Check → git clone → npm install → erster Start.
# Der erste Start öffnet den interaktiven Einrichtungs-Assistenten (config-wizard
# + startup-wizard) und danach das Dashboard auf http://localhost:3000.
#
# Usage:
#   ./install.sh                          # Clone nach ./Syx_Bridge-Auto-Translate-Mods
#   ./install.sh /pfad/zum/target         # In ein bestimmtes Verzeichnis klonen
#
# (Windows-Pendant: install.ps1 — gleicher Flow.)
#
set -euo pipefail

REPO_URL="https://github.com/vannon091118/Syx_Bridge-Auto-Translate-Mods.git"
TARGET_DIR="${1:-Syx_Bridge-Auto-Translate-Mods}"

echo "=================================================="
echo "  SyxBridge — Ein-Befehl-Setup (Linux/macOS)"
echo "=================================================="

# ── 1. Node.js-Check (v18+, identisch zu start.js) ─────────────────
if ! command -v node >/dev/null 2>&1; then
    echo "[FEHLER] Node.js wurde nicht gefunden."
    echo "Bitte installiere Node.js v18+ von https://nodejs.org/"
    exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [ "${NODE_MAJOR:-0}" -lt 18 ]; then
    echo "[FEHLER] Node.js v18+ wird benötigt — gefunden: $(node --version)"
    echo "Bitte aktualisiere Node.js von https://nodejs.org/"
    exit 1
fi
echo "[OK] Node.js $(node --version)"

# ── 2. git-Check + Clone ─────────────────────────────────────────────
if ! command -v git >/dev/null 2>&1; then
    echo "[FEHLER] git wurde nicht gefunden. Bitte installiere git (z.B. 'sudo apt install git')."
    exit 1
fi

if [ -d "${TARGET_DIR}/.git" ]; then
    echo "[INFO] Repo existiert bereits: ${TARGET_DIR} (überspringe Clone)"
    cd "${TARGET_DIR}"
elif [ -e "${TARGET_DIR}" ]; then
    echo "[FEHLER] ${TARGET_DIR} existiert bereits, ist aber kein gültiges Repo (kein .git)."
    echo "Bitte entferne den unvollständigen Ordner und starte erneut:"
    echo "  rm -rf \"${TARGET_DIR}\""
    exit 1
else
    echo "[INFO] Klone ${REPO_URL}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    cd "${TARGET_DIR}"
fi

# ── 3. Abhängigkeiten ─────────────────────────────────────────────────
# Root-package.json "prepare": "cd core && npm install" installiert core/ automatisch.
echo "[INFO] Installiere Abhängigkeiten (npm install)..."
npm install --no-audit --no-fund

# ── 4. Erster Start ───────────────────────────────────────────────────
echo ""
echo "[INFO] Erster Start — Einrichtungs-Assistent startet..."
echo "      (Dashboard danach auf http://localhost:3000)"
echo ""
npm start

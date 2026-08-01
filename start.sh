#!/usr/bin/env bash
#
# start.sh — SyxBridge Launcher (Linux/macOS)
# Dünner Wrapper: delegiert alles an den plattformübergreifenden Node.js-Launcher
# (start.js). Funktioniert wie start.bat auf Windows — identischer First-Run-Flow.
#
# Usage:
#   ./start.sh              → GUI mode (startet Backend + öffnet Browser)
#   ./start.sh --cli ...    → CLI mode (reicht Args an core/index.js durch)
#   npm start               → äquivalent zu ./start.sh (via package.json)
set -euo pipefail

# Ensure we run from the script's own directory (symlink-sicher via BASH_SOURCE)
cd "$(dirname "${BASH_SOURCE[0]:-$0}")"

# Node.js check — must be installed before we can do anything
if ! command -v node >/dev/null 2>&1; then
    echo "[FEHLER] Node.js wurde nicht gefunden."
    echo "Bitte installiere Node.js von https://nodejs.org/"
    exit 1
fi

# Delegate everything to the cross-platform Node.js launcher
# (start.js prüft selbst die Node-Version, damit der Check auf allen
#  Plattformen identisch läuft.)
exec node start.js "$@"

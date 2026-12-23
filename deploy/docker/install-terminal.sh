#!/usr/bin/env bash
# Installs MetaTrader 5 into the Wine prefix while the image is built.
set -euo pipefail
Xvfb :99 -screen 0 1280x1024x24 -nolisten tcp & screen=$!
sleep 2
wineboot --init
winecfg -v=win11
wineserver --wait
curl -fsSL -o /tmp/mt5setup.exe \
  https://download.mql5.com/cdn/web/metaquotes.software.corp/mt5/mt5setup.exe
timeout 600 wine /tmp/mt5setup.exe /auto || true
program="$WINEPREFIX/drive_c/Program Files/MetaTrader 5/terminal64.exe"
for _ in $(seq 60); do [ -f "$program" ] && break; sleep 5; done
sleep 10
wineserver --kill || true
kill "$screen"
rm -f /tmp/mt5setup.exe
[ -f "$program" ] || { echo "MetaTrader 5 was not installed" >&2; exit 1; }
# Without a screen nobody can press "Algo Trading", and without it the terminal refuses every order.
config="$(dirname "$program")/Config/common.ini"
grep -qsa 'E.x.p.e.r.t.s' "$config" ||
  printf '\r\n[Experts]\r\nAllowDllImport=0\r\nEnabled=1\r\nAccount=0\r\nProfile=0\r\n' |
  iconv -t UTF-16LE | { [ -f "$config" ] || printf '\xff\xfe'; cat; } >> "$config"

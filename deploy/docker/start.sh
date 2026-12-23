#!/usr/bin/env bash
# The web interface looks after the bot, and the bot opens the terminal when it needs it.
set -euo pipefail
rm -f /tmp/.X99-lock
Xvfb :99 -screen 0 1280x1024x24 -nolisten tcp &
trap 'wineserver --kill; exit 0' TERM INT
sleep 2
wine /python/python.exe -m fxwright --config 'Z:\app\state\config.yaml' web --no-browser &
wait $!

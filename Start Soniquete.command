#!/bin/bash
# Double-click to open Soniquete. Close this window to stop it.
cd "$(dirname "$0")/docs" || exit 1
PORT=8798
if ! curl -s "http://localhost:$PORT/" | grep -q "<title>Soniquete"; then
  # Always the same address: saved ideas belong to it.
  if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Another program is using port $PORT. Close it, then try again."
    read -r; exit 1
  fi
  python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
  SERVER=$!
  trap 'kill $SERVER 2>/dev/null' EXIT HUP INT TERM
  sleep 1
fi
open -a "Google Chrome" "http://localhost:$PORT/" || open "http://localhost:$PORT/"
echo "Soniquete is open at http://localhost:$PORT/"
echo "Close this window when you are done."
[ -n "$SERVER" ] && wait $SERVER

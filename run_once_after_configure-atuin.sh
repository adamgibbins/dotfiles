#!/usr/bin/env bash
set -euo pipefail

if atuin status >/dev/null 2>&1; then
  exit 0
fi

atuin login \
  -u "$(op read 'op://Personal/Atuin/username')" \
  -p "$(op read 'op://Personal/Atuin/password')" \
  -k "$(op read 'op://Personal/Atuin/Sync key')"
atuin import auto

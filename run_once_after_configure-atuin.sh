#!/usr/bin/env bash
set -euo pipefail

if atuin status >/dev/null 2>&1; then
  exit 0
fi

password=$(op read 'op://Personal/Atuin/password')
key=$(op read 'op://Personal/Atuin/Sync key')

ATUIN_PASSWORD=$password ATUIN_ENCRYPTION_KEY=$key \
  atuin login -u "$(op read 'op://Personal/Atuin/username')"
atuin import auto || true

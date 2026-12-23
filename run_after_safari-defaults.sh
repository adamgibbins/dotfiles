#!/usr/bin/env bash
# Runs on every apply: writes fail until the terminal has Full Disk Access.
set -euo pipefail

if ! {
  defaults write com.apple.Safari IncludeDevelopMenu -bool true &&
    defaults write com.apple.Safari WebKitDeveloperExtrasEnabledPreferenceKey -bool true
} 2>/dev/null; then
  echo "Safari settings skipped: grant the terminal Full Disk Access" >&2
fi

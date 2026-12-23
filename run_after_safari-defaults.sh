#!/usr/bin/env bash
# Runs on every apply: writes fail until the terminal has Full Disk Access.
set -euo pipefail

{
  defaults write com.apple.Safari IncludeDevelopMenu -bool true
  defaults write com.apple.Safari WebKitDeveloperExtrasEnabledPreferenceKey -bool true
  # Tab layout: 0 separate, 1 compact, 2 vertical
  defaults write com.apple.Safari TabBarStyle -int 2
} 2>/dev/null || echo "Safari settings skipped: grant the terminal Full Disk Access" >&2

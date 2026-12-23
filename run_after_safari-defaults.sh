#!/usr/bin/env bash
# Runs on every apply: writes fail until the terminal has Full Disk Access.
set -euo pipefail

{
  defaults write com.apple.Safari IncludeDevelopMenu -bool true
  defaults write com.apple.Safari WebKitDeveloperExtrasEnabledPreferenceKey -bool true
  defaults write com.apple.Safari ShowFullURLInSmartSearchField -bool true
  defaults write com.apple.Safari ShowOverlayStatusBar -bool true
  defaults write com.apple.Safari AutoOpenSafeDownloads -bool false
  defaults write com.apple.Safari WebKitPreferences.tabFocusesLinks -bool true
  defaults write com.apple.Safari AutoFillPasswords -bool false
  defaults write com.apple.Safari AutoFillCreditCardData -bool false
  defaults write com.apple.Safari AlwaysRestoreSessionAtLaunch -bool true
  # Tab layout: 0 separate, 1 compact, 2 vertical
  defaults write com.apple.Safari TabBarStyle -int 2
} 2>/dev/null || echo "Safari settings skipped: grant the terminal Full Disk Access" >&2

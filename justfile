# Apply dotfiles
default:
    chezmoi init --source=. --apply

# Show pending changes
diff:
    chezmoi diff --source=.

# Upgrade everything
upgrade:
    brew update && \
    brew bundle --global && \
    brew upgrade --yes
    mise upgrade
    zsh -c 'source ~/.local/share/antidote/antidote.zsh && antidote update'
    ~/.local/share/tmux/plugins/tpm/bin/update_plugins all
    ya pkg upgrade --discard
    chezmoi re-add --source=. ~/.config/yazi/package.toml
    gh extension upgrade --all
    nvim --headless '+Lazy! sync' +qa
    softwareupdate -ia
#   chezmoi apply --source=. --refresh-externals
#   -brew bundle cleanup --global

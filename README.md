My dotfiles, managed by [chezmoi](https://www.chezmoi.io/).

## Bootstrap

1. Install [Homebrew](https://brew.sh/), then the tools chezmoi needs:

   ```sh
   eval "$(/opt/homebrew/bin/brew shellenv)"
   brew install chezmoi age
   brew install --cask 1password 1password-cli
   ```

2. Sign in to 1Password. Turn on **Settings > Developer > Integrate with 1Password CLI**.
   Check that `op vault list` works.

3. Clone and apply:

   ```sh
   chezmoi init --apply --source ~/src/adamgibbins/dotfiles git@github.com:adamgibbins/dotfiles.git
   ```

#!/usr/bin/env bash
# Renders each template as a personal and a work Mac, then checks the result.
set -uo pipefail

rc=0
for personal in true false; do
  data="{\"personal\":$personal,\"chezmoi\":{\"os\":\"darwin\"}}"
  for template; do
    if ! output=$(chezmoi execute-template --override-data "$data" <"$template"); then
      echo "^ $template does not render (personal=$personal)" >&2
      rc=1
      continue
    fi
    case $template in
      run_*.sh.tmpl)
        shellcheck -s bash - <<<"$output"
        ;;
      dot_config/zsh/*)
        zsh -n <<<"$output"
        ;;
      dot_config/git/*)
        git config --file - --list <<<"$output" >/dev/null
        ;;
      dot_config/homebrew/*)
        ruby -c <<<"$output" >/dev/null
        ;;
      *.toml.tmpl)
        # shellcheck disable=SC2016 # $_ is a template variable.
        chezmoi execute-template --with-stdin \
          '{{ $_ := fromToml .chezmoi.stdin }}' <<<"$output"
        ;;
    esac || {
      echo "^ $template is invalid (personal=$personal)" >&2
      rc=1
    }
  done
done
exit "$rc"

#!/usr/bin/env bash
set -euo pipefail

repo=Olovyannikov/coffee-talk
if [[ $(git branch --show-current) != main ]] || [[ $(git remote get-url origin) != "https://github.com/$repo.git" ]]; then
  echo "Проверьте ветку main и адрес origin для $repo." >&2
  exit 1
fi

# Never change the visibility of an existing repository.
if ! info=$(gh api "repos/$repo" --jq .full_name 2>&1); then
  if [[ $info == *"HTTP 404"* ]] && [[ $(gh api user --jq .login) == "${repo%/*}" ]]; then
    gh repo create "$repo" --public
  else
    echo "$info" >&2
    exit 1
  fi
fi

sha=$(git rev-parse HEAD)
before=$(git ls-remote origin refs/heads/main | cut -f1)
git push -u origin main
pages="repos/$repo/pages"
if mode=$(gh api "$pages" --jq .build_type 2>&1); then
  if [[ $mode != workflow ]]; then
    gh api --method PUT "$pages" -f build_type=workflow --silent
  fi
elif [[ $mode == *"HTTP 404"* ]]; then
  gh api --method POST "$pages" -f build_type=workflow --silent
else
  echo "$mode" >&2
  exit 1
fi

latest_run() {
  gh run list -R "$repo" --workflow pages.yml --commit "$sha" --limit 1 --json databaseId --jq '.[0].databaseId // empty'
}
previous=''
if [[ $sha == "$before" ]]; then
  previous=$(latest_run)
  gh workflow run pages.yml -R "$repo" --ref main
fi
for ((i=0; i<30; i++)); do
  run=$(latest_run) || run=''
  if [[ -n $run && $run != "$previous" ]]; then
    gh run watch "$run" -R "$repo" --exit-status
    gh api "$pages" --jq .html_url
    exit 0
  fi
  sleep 3
done
echo "Не удалось подтвердить запуск. Проверьте https://github.com/$repo/actions" >&2
exit 1

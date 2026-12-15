#!/usr/bin/env bash
set -euo pipefail

repo=Olovyannikov/coffee-talk
if [[ $(git branch --show-current) != main ]] || [[ $(git remote get-url origin) != "https://github.com/$repo.git" ]]; then
  echo "Проверьте ветку main и адрес origin для $repo." >&2
  exit 1
fi

# Only retry a proxy DNS failure. Leave proxy authentication and policy errors intact.
check_github() {
  curl --silent --show-error --max-time 10 --output /dev/null https://api.github.com/
}
if check_github; then
  echo 'Соединение с GitHub установлено.'
else
  error=$?
  if [[ $error != 5 || -z ${https_proxy:-} ]]; then
    echo 'Не удалось подключиться к GitHub. Авторизация не менялась.' >&2
    exit "$error"
  fi
  echo 'Не удалось определить адрес прокси. Проверяю прямое соединение с GitHub.' >&2
  unset https_proxy http_proxy
  if ! check_github; then
    echo 'GitHub недоступен и напрямую. Публикация остановлена до входа в GitHub.' >&2
    exit 1
  fi
fi

if [[ ${1:-} == --login ]] && ! gh auth status --hostname github.com >/dev/null 2>&1; then
  gh auth login --hostname github.com --git-protocol https --web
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
    break
  fi
  sleep 3
done
if [[ -z $run || $run == "$previous" ]]; then
  echo "Не удалось подтвердить запуск. Проверьте https://github.com/$repo/actions" >&2
  exit 1
fi

site=$(gh api "$pages" --jq .html_url)
site="${site%/}"
tempdir=$(mktemp -d)
trap 'rm -f "$tempdir/main.html" "$tempdir/deep.html" "$tempdir/practice.pdf"; rmdir "$tempdir"' EXIT
for attempt in {1..10}; do
  if curl -fsSL --max-time 20 "$site/" -o "$tempdir/main.html" &&
     grep -q '<title>Батч-брю и эспрессо' "$tempdir/main.html" &&
     curl -fsSL --max-time 20 "$site/deep/" -o "$tempdir/deep.html" &&
     grep -q '<title>Что такое кофе?' "$tempdir/deep.html" &&
     curl -fsSL --max-time 20 "$site/practice.pdf" -o "$tempdir/practice.pdf" &&
     cmp -s public/practice.pdf "$tempdir/practice.pdf"; then
    printf 'Проверены страницы и лист практики\n%s/\n%s/deep/\n%s/practice.pdf\n' "$site" "$site" "$site"
    exit 0
  fi
  sleep 6
done
echo "Сборка опубликована, но не удалось проверить все файлы по адресу $site/" >&2
exit 1

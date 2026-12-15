#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:/Library/Frameworks/Python.framework/Versions/Current/bin:$PATH"
print 'Baristas (2019)'
print 'Оставьте окно открытым до завершения загрузки.'
if ! python3 -Bu scripts/baristas.py; then
  print 'Загрузка не завершена. Файлы первого и второго фильмов не изменены.'
  if [[ -t 0 ]]; then
    read -r '?Нажмите Enter, чтобы закрыть окно.'
  fi
  exit 1
fi
open -R "$PWD/media.local/Baristas (2019).mkv"

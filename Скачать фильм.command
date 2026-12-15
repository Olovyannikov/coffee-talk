#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:/Library/Frameworks/Python.framework/Versions/Current/bin:$PATH"
movie="$PWD/media.local/A Film About Coffee.mp4"

if [[ ! -s "$movie" ]]; then
  print 'A Film About Coffee'
  print 'Оставьте это окно открытым до завершения обработки.'
  if ! python3 -u scripts/film.py; then
    print 'Не удалось подготовить фильм. Сохраните последние строки ошибки из этого окна.'
    if [[ -t 0 ]]; then
      read -r '?Нажмите Enter, чтобы закрыть окно.'
    fi
    exit 1
  fi
fi

print "Фильм готов. Файл сохранён в $movie"
open -R "$movie"

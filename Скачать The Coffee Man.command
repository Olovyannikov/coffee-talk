#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:/Library/Frameworks/Python.framework/Versions/Current/bin:$PATH"
print 'The Coffee Man · русские субтитры'
print 'Оставьте это окно открытым до завершения обработки.'
if ! python3 -Bu scripts/coffee_man.py; then
  print 'Подготовка не завершена. Уже скачанные файлы сохранены в media.local.'
  if [[ -t 0 ]]; then
    read -r '?Нажмите Enter, чтобы закрыть окно.'
  fi
  exit 1
fi
open -R "$PWD/media.local/The Coffee Man.mp4"

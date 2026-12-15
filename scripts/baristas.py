"""Подготовить Baristas (2019) с русской дорожкой для локального просмотра."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

from film import MEDIA, probe

PAGE = "https://www.dokonlin.online/video/baristy-baristas-2019-33-42.html"
OUTPUT = MEDIA / "Baristas (2019).mkv"
SUBS = MEDIA / "Baristas (2019).ru.srt"
PLAYER = Path(__file__).with_name("baristas-player.mjs")
WORK = MEDIA / ".baristas-parts"


def save_subtitles():
    vtt = WORK / "russian.vtt"
    if SUBS.is_file() or not vtt.is_file():
        return
    with tempfile.TemporaryDirectory(dir=WORK) as work:
        srt = Path(work) / "sub.srt"
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-f", "webvtt",
                        "-i", vtt, "-c:s", "srt", srt], check=True)
        text = srt.read_text(encoding="utf-8-sig")
        if "-->" in text and re.search("[А-Яа-яЁё]", text):
            srt.rename(SUBS)
            print("Количество русских реплик —", text.count("-->"))


def player(mode):
    print("Открываю фильм в отдельном временном профиле Chrome…")
    result = subprocess.run(["node", PLAYER, PAGE, WORK, mode], stdout=subprocess.PIPE, text=True)
    save_subtitles()
    if result.returncode:
        sys.exit("Загрузка прервана. Полученные фрагменты сохранены.")
    files = [Path(p) for p in json.loads(result.stdout)]
    if not all(p.is_relative_to(WORK) and p.name == "local.m3u8" and p.is_file() for p in files):
        sys.exit("Не удалось проверить локальный плейлист.")
    return files


def complete(path, require_subs=False):
    if not path.is_file():
        return False
    try:
        info = probe(path)
        streams = {s["codec_type"] for s in info["streams"]}
        rus = any(s["codec_type"] == "subtitle" and s.get("tags", {}).get("language") == "rus"
                  for s in info["streams"])
        return ({"audio", "video"} <= streams and (rus or not require_subs)
                and 5100 <= float(info["format"]["duration"]) <= 6600)
    except (subprocess.CalledProcessError, KeyError, ValueError):
        return False


def stream_input(path, work, kind):
    """Use one MP4 header per uninterrupted run, even across a quality switch."""
    direct = ["-protocol_whitelist", "file", "-i", path]
    if path.suffix != ".m3u8":
        return direct, []
    lines = path.read_text().splitlines()
    runs = []
    for line in lines:
        if line.startswith("#EXT-X-MAP:"):
            name = re.fullmatch(r'#EXT-X-MAP:URI="(init-[0-9a-f]+[.]mp4)"', line)
            if not name:
                sys.exit("Некорректное имя заголовка видео.")
            runs.append([path.parent / name[1]])
        elif line and not line.startswith("#") and runs:
            if not re.fullmatch(r"[0-9]+(?:-[0-9a-f]+)?[.]m4s", line):
                sys.exit("Некорректное имя фрагмента.")
            runs[-1].append(path.parent / line)
    if len(runs) < 2:
        return direct, []

    print("Собираю участки с разными заголовками MP4…")
    timeline = []
    sizes = set()
    for n, run in enumerate(runs):
        clip = work / f"{kind}-{n}.mp4"
        with clip.open("wb") as out:
            for part in run:
                with part.open("rb") as src:
                    shutil.copyfileobj(src, out, length=1024*1024)
        info = probe(clip)
        start = float(info["format"]["start_time"])
        timeline.append((clip.name, start))
        if kind == "video":
            stream = next(s for s in info["streams"] if s["codec_type"] == "video")
            sizes.add((stream["width"], stream["height"]))

    # У каждого заголовка может быть указана длительность всего фильма.
    # Интервалы определяем по фактическому началу соседних участков.
    listing = work / f"{kind}.ffconcat"
    with listing.open("w") as out:
        print("ffconcat version 1.0", file=out)
        for i, (name, start) in enumerate(timeline):
            print("file", name, file=out)
            if i+1 < len(timeline):
                interval = timeline[i+1][1] - start
                if interval <= 0:
                    sys.exit("Нарушена последовательность фрагментов.")
                print("duration", f"{interval:.6f}", file=out)
    video_options = []
    if len(sizes) > 1:
        w, h = max(sizes)
        print(f"Привожу видео к единому размеру {w}×{h}. Звук сохраняю без перекодирования.")
        video_options = ["-vf", f"scale={w}:{h}:flags=lanczos,setsar=1",
                         "-c:v", "libx264", "-crf", "16", "-preset", "veryfast", "-pix_fmt", "yuv420p"]
    return ["-protocol_whitelist", "file", "-f", "concat", "-safe", "1", "-i", listing], video_options


def finish(files):
    print("Проверяю фрагменты фильма…")
    if files[0].suffix == ".m3u8":
        duration = sum(float(t) for t in re.findall(r"^#EXTINF:([0-9.]+),", files[0].read_text(), re.M))
    else:
        duration = float(probe(files[0])["format"]["duration"])
    with_subs = SUBS.is_file()
    target = OUTPUT if with_subs else MEDIA / "baristas-2019-source.mkv"
    with tempfile.TemporaryDirectory(dir=MEDIA) as work:
        args = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-stats"]
        video, options = stream_input(files[0], Path(work), "video")
        args += video
        if len(files) == 2:
            args += stream_input(files[1], Path(work), "audio")[0]
        if with_subs:
            args += ["-i", SUBS]
        args += ["-map", "0:v:0", "-map", f"{len(files)-1}:a:0"]
        if with_subs:
            args += ["-map", f"{len(files)}:s:0", "-metadata:s:s:0", "language=rus",
                     "-metadata:s:s:0", "title=Русский", "-disposition:s:0", "default"]
        result = Path(work) / "result.mkv"
        subprocess.run([*args, "-c", "copy", *options, "-metadata", "title=Baristas (2019)", result], check=True)
        if not complete(result, require_subs=with_subs):
            sys.exit("Не удалось подтвердить длительность фильма или состав дорожек.")
        if abs(float(probe(result)["format"]["duration"]) - duration) > 2:
            sys.exit("Длительность сборки отличается от оригинала. Исходные фрагменты сохранены.")
        if target.exists():
            sys.exit(f"Файл уже существует. Проверьте {target}")
        result.rename(target)
    return target


def main():
    if complete(OUTPUT, True):
        print("Фильм уже сохранён.", OUTPUT)
        return
    MEDIA.mkdir(exist_ok=True)
    WORK.mkdir(exist_ok=True)
    save_subtitles()
    source = next((p for p in MEDIA.glob("baristas-2019-*.mkv") if complete(p)), None)
    if source:
        if not SUBS.is_file():
            player("subs")
        if not SUBS.is_file():
            sys.exit("В плеере не обнаружены русские субтитры. Видео сохранено.")
        files = [source]
    else:
        files = player("video" if SUBS.is_file() else "both")
        if len(files) not in (1, 2):
            sys.exit("Не получен плейлист фильма.")
    target = finish(files)
    # Удаляем только созданные загрузчиком фрагменты после проверки готового MKV.
    for path in files:
        if path.name == "local.m3u8" and path.parent.parent == WORK:
            shutil.rmtree(path.parent)
    if target != OUTPUT:
        sys.exit(f"Фильм сохранён в {target}. Для добавления субтитров повторите запуск с русской дорожкой.")
    print("Готово.", OUTPUT)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(f"Ошибка запуска {error.cmd[0]}. См. сообщение выше.")

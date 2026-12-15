"""Скачать The Coffee Man и подготовить русскую дорожку для показа."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

from film import MEDIA, get_downloader, probe

URL = "https://www.youtube.com/watch?v=pguPyuvMvDU"
SOURCE = MEDIA / "youtube-pguPyuvMvDU.mkv"
OUTPUT = MEDIA / "The Coffee Man.mp4"
RUSSIAN = MEDIA / "The Coffee Man.ru.srt"
ENGLISH = MEDIA / "The Coffee Man.en.srt"


def subtitle_tracks(info):
    manual = info.get("subtitles") or {}
    auto = info.get("automatic_captions") or {}
    for lang in manual:
        if lang.split("-")[0] == "ru":
            yield lang, False
    # yt-dlp указывает язык исходных авторских субтитров после дефиса.
    for lang in sorted(auto, key=lambda x: (not x.startswith("ru-en"), x != "ru")):
        if lang.split("-")[0] == "ru" and lang not in manual:
            yield lang, True
    for tracks, generated in [(manual, False), (auto, True)]:
        for lang in tracks:
            if lang in ("en", "en-orig", "en-US", "en-GB"):
                yield lang, generated
                break


def captions(command):
    info = json.loads(subprocess.check_output([*command, "--dump-single-json",
                                               "--write-auto-subs", URL]))
    print(info.get("title", "The Coffee Man"))
    with tempfile.TemporaryDirectory(dir=MEDIA) as work:
        for lang, generated in subtitle_tracks(info):
            russian = lang.startswith("ru")
            print("Проверяю дорожку", lang)
            result = subprocess.run([*command, "--skip-download",
                                     "--write-auto-subs" if generated else "--write-subs",
                                     "--sub-langs", re.escape(lang), "--sub-format", "vtt/best",
                                     "--convert-subs", "srt", "--sleep-subtitles", "2",
                                     "-o", str(Path(work) / "track.%(ext)s"), URL])
            track = Path(work) / f"track.{lang}.srt"
            if result.returncode or not track.is_file():
                continue
            text = track.read_text(encoding="utf-8-sig")
            if "-->" not in text or (russian and not re.search("[А-Яа-яЁё]", text)):
                continue
            if russian:
                target = MEDIA / "The Coffee Man.auto.ru.srt" if generated else RUSSIAN
                track.replace(target)
                return target
            if not ENGLISH.exists():
                track.replace(ENGLISH)
            break
    return None


def mux(source, subtitles, target):
    info = probe(source)
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    audio = next(s for s in info["streams"] if s["codec_type"] == "audio")
    vopts = ["-c:v", "copy"] if video["codec_name"] == "h264" else [
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p"]
    aopts = ["-c:a", "copy"] if audio["codec_name"] == "aac" else ["-c:a", "aac", "-b:a", "192k"]
    label = "Русский · автоперевод" if ".auto." in subtitles.name else "Русский"
    print("Собираю MP4. Дорожка —", label)
    with tempfile.TemporaryDirectory(dir=target.parent) as work:
        temp = Path(work) / "movie.mp4"
        subprocess.run(["ffmpeg", "-nostdin", "-v", "warning", "-stats", "-i", source,
                        "-i", subtitles, "-map", "0:v:0", "-map", "0:a:0", "-map", "1:s:0",
                        *vopts, *aopts, "-c:s", "mov_text", "-metadata:s:s:0", "language=rus",
                        "-metadata:s:s:0", f"handler_name={label}", "-disposition:s:0", "default",
                        "-metadata", "title=The Coffee Man", "-movflags", "+faststart", temp], check=True)
        result = probe(temp)
        if abs(float(result["format"]["duration"]) - float(info["format"]["duration"])) > 2:
            sys.exit("Проверьте длительность исходника и субтитров.")
        if not any(s.get("tags", {}).get("language") == "rus" and s["codec_type"] == "subtitle"
                   for s in result["streams"]):
            sys.exit("Не удалось добавить русскую дорожку.")
        if not target.exists():
            temp.rename(target)


def main():
    if OUTPUT.is_file():
        print("Файл уже готов.", OUTPUT)
        return
    MEDIA.mkdir(exist_ok=True)
    command = get_downloader()
    if shutil.which("node"):
        command += ["--js-runtimes", "node"]
    if not SOURCE.is_file():
        print("Загружаю оригинал с YouTube…")
        subprocess.run([*command, "--no-overwrites", "--abort-on-unavailable-fragments",
                        "-f", "bv*+ba/b", "--merge-output-format", "mkv",
                        "--remux-video", "mkv", "-o", str(SOURCE.with_suffix(".%(ext)s")), URL],
                       check=True)
    auto = MEDIA / "The Coffee Man.auto.ru.srt"
    track = next((p for p in (RUSSIAN, auto) if p.is_file()), None)
    if not track:
        track = captions(command)
    if not track:
        if ENGLISH.is_file():
            sys.exit(f"Получены английские субтитры для перевода — {ENGLISH}")
        sys.exit("YouTube не предоставил субтитры. Видео сохранено отдельно.")
    mux(SOURCE, track, OUTPUT)
    print("Готово.", OUTPUT, track, sep="\n")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(f"Не удалось выполнить {error.cmd[0]}. См. сообщение выше.")

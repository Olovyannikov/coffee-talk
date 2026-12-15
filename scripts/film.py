"""Подготовить локальную копию A Film About Coffee для проектора."""
import argparse
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import venv

MEDIA = Path(__file__).resolve().parents[1] / "media.local"
YOUTUBE = "https://www.youtube.com/watch?v=lJuACdc030w"
VK = "https://vkvideo.ru/video-127084605_456239018"
SOURCES = {
    YOUTUBE: MEDIA / "youtube-lJuACdc030w.mkv",
    VK: MEDIA / "vk-456239018.mkv",
}


def get_downloader():
    if shutil.which("yt-dlp"):
        downloader = ["yt-dlp"]
    elif importlib.util.find_spec("yt_dlp"):
        downloader = [sys.executable, "-m", "yt_dlp"]
    else:
        env = MEDIA / "tools"
        python = env / "bin/python"
        if not python.exists():
            venv.create(env, with_pip=True)
        if not (env / "bin/yt-dlp").exists():
            print("Устанавливаю загрузчик в папку проекта…")
            subprocess.run([python, "-m", "pip", "install", "--disable-pip-version-check",
                            "--only-binary=:all:", "yt-dlp[default]"], check=True)
        downloader = [python, "-m", "yt_dlp"]
    return [*downloader, "--ignore-config", "--no-playlist"]


def check_youtube(command):
    print("Проверяю видео на YouTube…")
    data = json.loads(subprocess.check_output([*command, "--dump-single-json", YOUTUBE]))
    title = data.get("title") or ""
    seconds = int(data.get("duration") or 0)
    height = data.get("height")
    subtitles = data.get("subtitles") or {}
    russian = any(lang == "ru" or lang.startswith("ru-") for lang in subtitles)
    print("YouTube —", title)
    print("Длительность", f"{seconds // 60} мин {seconds % 60} с" if seconds else "неизвестна")
    print("Разрешение", f"{height}p" if height else "неизвестно")
    print("Отдельные русские субтитры", "есть" if russian else "не найдены")
    normalized = " ".join(title.casefold().split())
    return (any(name in normalized for name in ("film about coffee", "фильм о кофе", "фильм про кофе"))
            and 3600 <= seconds <= 4500 and not data.get("is_live"))


def download():
    for source in SOURCES.values():
        if source.is_file():
            print("Использую уже загруженный оригинал.", source.name)
            return source

    downloader = get_downloader()
    for url, source in SOURCES.items():
        command = downloader.copy()
        try:
            if url == YOUTUBE:
                if shutil.which("node"):
                    command += ["--js-runtimes", "node"]
                if not check_youtube(command):
                    print("Название или длительность не совпадают с ожидаемыми. Перехожу к VK Видео.")
                    continue
            print("Загружаю фильм из", "YouTube…" if url == YOUTUBE else "VK Видео…")
            subprocess.run([*command, "--no-overwrites", "--abort-on-unavailable-fragments",
                            "-f", "bv*+ba/b", "--merge-output-format", "mkv",
                            "--remux-video", "mkv", "--embed-subs", "--sub-langs", "ru.*,en.*",
                            "-o", str(source.with_suffix(".%(ext)s")), url], check=True)
            if source.is_file():
                return source
        except (subprocess.CalledProcessError, json.JSONDecodeError):
            if url == VK:
                raise
        print("Не удалось получить видео с YouTube. Перехожу к VK Видео.")
    sys.exit("Загрузчик не сохранил фильм.")


def probe(path):
    info = subprocess.check_output(["ffprobe", "-v", "error", "-show_streams",
                                    "-show_format", "-of", "json", path])
    return json.loads(info)


def prepare(source, preview):
    data = probe(source)
    streams = data["streams"]
    video = next(s for s in streams if s["codec_type"] == "video"
                 and not s["disposition"].get("attached_pic"))
    audio = [s for s in streams if s["codec_type"] == "audio"]
    if not audio:
        sys.exit("В исходнике нет звуковой дорожки.")
    duration = float(data["format"]["duration"])
    if source in SOURCES.values() and duration < 3600:
        sys.exit("Видео короче часа. Проверьте, полная ли это версия фильма.")
    if video.get("color_transfer") in ("smpte2084", "arib-std-b67"):
        sys.exit("Исходник в HDR. Для проектора нужно отдельно настроить преобразование в SDR.")

    width, height = video["width"], video["height"]
    print(f"Исходник: {width}×{height}, {duration:.1f} с, {video['avg_frame_rate']} кадр/с", flush=True)
    filters = []
    if video.get("field_order") in ("tt", "tb", "bb", "bt"):
        filters.append("bwdif=mode=send_frame")
    if width < 1920 and height < 1080:
        filters += ["hqdn3d=1.2:1.0:2.0:1.5",
                    "scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos"]
    else:
        filters.append("hqdn3d=0.7:0.6:1.0:0.8")
    filters.append("cas=strength=0.20:planes=1")

    target = MEDIA / ("Preview.mp4" if preview else "A Film About Coffee.mp4")
    if target.exists():
        sys.exit(f"Файл уже существует, оставляю без изменений: {target}")
    command = ["ffmpeg", "-hide_banner", "-loglevel", "warning", "-stats", "-n"]
    if preview:
        command += ["-ss", str(min(duration / 3, 300))]
    command += ["-i", source, "-map", f"0:{video['index']}", "-map", "0:a"]
    for s in streams:
        if s["codec_type"] == "subtitle":
            if s["codec_name"] in {"subrip", "ass", "ssa", "webvtt", "mov_text", "text"}:
                command += ["-map", f"0:{s['index']}"]
            else:
                print("Графические субтитры останутся только в оригинале.", flush=True)
    if preview:
        command += ["-t", "20"]
    command += ["-vf", ",".join(filters), "-c:v", "libx264", "-crf", "16",
                "-preset", "medium", "-pix_fmt", "yuv420p", "-c:s", "mov_text"]
    for n, track in enumerate(audio):
        if track["codec_name"] == "aac":
            command += [f"-c:a:{n}", "copy"]
        else:
            command += [f"-c:a:{n}", "aac", f"-b:a:{n}", "256k"]
    print("Обрабатываю видео. Оригинал сохранён отдельно.")
    with tempfile.TemporaryDirectory(dir=MEDIA) as work:
        temporary = Path(work) / target.name
        subprocess.run([*command, "-movflags", "+faststart", temporary], check=True)
        result = probe(temporary)
        if not preview and abs(float(result["format"]["duration"]) - duration) > 1:
            sys.exit("Длительность изменилась больше чем на секунду. Проверьте оригинал.")
        if not target.exists():
            temporary.rename(target)
    print(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, nargs="?", help="Локальный исходник вместо загрузки")
    parser.add_argument("--preview", action="store_true", help="Сделать пробный фрагмент на 20 секунд")
    args = parser.parse_args()
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            sys.exit(f"Для обработки видео требуется {tool}.")
    MEDIA.mkdir(exist_ok=True)
    try:
        prepare(args.file.resolve() if args.file else download(), args.preview)
    except subprocess.CalledProcessError as error:
        sys.exit(f"Ошибка запуска {error.cmd[0]}. Подготовка фильма не завершена.")

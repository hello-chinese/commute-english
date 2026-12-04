#!/usr/bin/env python3
"""
Generate episode audio from the markdown script.
Dependencies:
  pip install edge-tts
  ffmpeg (system package)

Usage:
  python scripts/generate-audio.py public/episodes/episode-01-script.md public/audio/episode-01.mp3
  python scripts/generate-audio.py public/episodes/episode-01-script.md public/audio/episode-01.mp3 +20%
"""

import asyncio
import os
import re
import subprocess
import sys
import tempfile

CN_VOICE = "zh-CN-XiaoxiaoNeural"
EN_VOICE = "en-US-JennyNeural"
PAUSE_SECONDS = 7


def parse_script(path: str):
    """Parse markdown script into segments."""
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()

    segments = []
    title = None

    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        if line.startswith("# "):
            title = line.lstrip("# ").strip()
            continue
        if line.startswith("**"):
            continue
        if line.startswith("---"):
            continue

        # [TITLE] tag overrides title
        m = re.match(r"\[TITLE\]\s*(.+)", line)
        if m:
            title = m.group(1).strip()
            continue

        m = re.match(r"\[ZH\]\s*(.+)", line)
        if m:
            segments.append({"type": "zh", "text": m.group(1).strip()})
            continue

        m = re.match(r"\[EN\]\s*(.+)", line)
        if m:
            segments.append({"type": "en", "text": m.group(1).strip()})
            continue

        m = re.match(r"\[PAUSE\s+(\d+)\]", line)
        if m:
            seconds = int(m.group(1))
            segments.append({"type": "pause", "seconds": seconds})
            continue

    return title, segments


async def generate_speech(text: str, voice: str, out_path: str, rate: str):
    proc = await asyncio.create_subprocess_exec(
        "edge-tts",
        "--voice", voice,
        "--rate", rate,
        "--text", text,
        "--write-media", out_path,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    _, stderr = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"edge-tts failed: {stderr.decode()}")


def make_silence(seconds: int, out_path: str):
    subprocess.run(
        [
            "ffmpeg", "-y", "-f", "lavfi", "-i",
            f"anullsrc=r=24000:cl=mono", "-t", str(seconds),
            "-acodec", "libmp3lame", "-b:a", "64k", "-ac", "1",
            out_path,
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True,
    )


def concatenate_files(file_list: list, output: str):
    list_path = output + ".txt"
    with open(list_path, "w", encoding="utf-8") as f:
        for item in file_list:
            f.write(f"file '{item}'\n")

    subprocess.run(
        [
            "ffmpeg", "-y", "-f", "concat", "-safe", "0",
            "-i", list_path, "-acodec", "libmp3lame",
            "-b:a", "64k", "-ac", "1", "-ar", "24000",
            output,
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True,
    )

    os.remove(list_path)


async def main(script_path: str, output_path: str, rate: str):
    output_path = os.path.abspath(output_path)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    title, segments = parse_script(script_path)
    print(f"Title: {title}")
    print(f"Segments: {len(segments)}")
    print(f"TTS rate: {rate}")

    with tempfile.TemporaryDirectory() as tmpdir:
        files: list[str] = []
        tasks = []

        # Collect TTS generation tasks
        for i, seg in enumerate(segments):
            if seg["type"] == "zh":
                out = os.path.join(tmpdir, f"{i:04d}_zh.mp3")
                tasks.append(("zh", seg["text"], out))
                files.append(out)
            elif seg["type"] == "en":
                out = os.path.join(tmpdir, f"{i:04d}_en.mp3")
                tasks.append(("en", seg["text"], out))
                files.append(out)
            elif seg["type"] == "pause":
                out = os.path.join(tmpdir, f"{i:04d}_pause.mp3")
                make_silence(seg["seconds"], out)
                files.append(out)

        # Run TTS in batches to avoid overwhelming the process
        print("Generating TTS audio...")
        batch_size = 8
        for i in range(0, len(tasks), batch_size):
            batch = tasks[i : i + batch_size]
            await asyncio.gather(
                *[
                    generate_speech(
                        text,
                        CN_VOICE if lang == "zh" else EN_VOICE,
                        out,
                        rate,
                    )
                    for lang, text, out in batch
                ]
            )
            print(f"  {min(i + batch_size, len(tasks))}/{len(tasks)}")

        print("Concatenating final MP3...")
        concatenate_files(files, output_path)

    print(f"Done: {output_path}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        script = sys.argv[0]
        print(f"Usage: python {script} <script.md> <output.mp3> [rate]")
        print(f"  rate: edge-tts speech rate, e.g. +0%, +20% (default: +0%)")
        sys.exit(1)

    rate = sys.argv[3] if len(sys.argv) > 3 else "+0%"
    asyncio.run(main(sys.argv[1], sys.argv[2], rate))

#!/usr/bin/env python3
"""
Generate per-sentence cue timings for an episode.

Reads the markdown script and uses edge-tts SentenceBoundary metadata to compute
accurate start/end times for every spoken line. The generated JSON can be used
by the listening page to highlight and scroll the current sentence.

Dependencies:
  pip install edge-tts

Usage:
  python scripts/generate-cues.py public/episodes/episode-01-script.md \
         public/episodes/episode-01-cues.json
  python scripts/generate-cues.py --rate +18% public/episodes/episode-01-script.md \
         public/episodes/episode-01-cues.json
"""

import argparse
import asyncio
import json
import os
import re
import sys
from pathlib import Path

import edge_tts

CN_VOICE = "zh-CN-XiaoxiaoNeural"
EN_VOICE = "en-US-JennyNeural"
TICKS_PER_SECOND = 10_000_000


def parse_script(path: str):
    """Parse markdown script into segments with section headings."""
    text = Path(path).read_text(encoding="utf-8")

    segments = []
    title = None
    current_section = None

    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue

        if line.startswith("# "):
            title = line.lstrip("# ").strip()
            continue

        if line.startswith("## "):
            current_section = line.lstrip("# ").strip()
            continue

        if line.startswith("**") or line.startswith("---"):
            continue

        m = re.match(r"\[TITLE\]\s*(.+)", line)
        if m:
            title = m.group(1).strip()
            continue

        m = re.match(r"\[ZH\]\s*(.+)", line)
        if m:
            segments.append({
                "type": "zh",
                "text": m.group(1).strip(),
                "section": current_section,
            })
            continue

        m = re.match(r"\[EN\]\s*(.+)", line)
        if m:
            segments.append({
                "type": "en",
                "text": m.group(1).strip(),
                "section": current_section,
            })
            continue

        m = re.match(r"\[PAUSE\s+(\d+(?:\.\d+)?)\]", line)
        if m:
            segments.append({
                "type": "pause",
                "seconds": float(m.group(1)),
                "section": current_section,
            })
            continue

    return title, segments


async def measure_segment(text: str, voice: str, rate: str):
    """Return the duration of a TTS utterance in seconds using SentenceBoundary."""
    communicate = edge_tts.Communicate(text, voice=voice, boundary="SentenceBoundary", rate=rate)
    last_end_ticks = 0
    async for chunk in communicate.stream():
        if chunk["type"] in ("WordBoundary", "SentenceBoundary"):
            offset = chunk.get("offset") or 0
            duration = chunk.get("duration") or 0
            last_end_ticks = max(last_end_ticks, offset + duration)

    if last_end_ticks == 0:
        # Fallback: rough estimate so the build doesn't break.
        words = max(len(text.split()), 1)
        return words * 0.5

    return last_end_ticks / TICKS_PER_SECOND


async def measure_all(segments: list, rate: str):
    """Measure durations for all text segments in batches."""
    # Prepare tasks preserving index order.
    tasks = []
    for i, seg in enumerate(segments):
        if seg["type"] == "zh":
            tasks.append((i, measure_segment(seg["text"], CN_VOICE, rate)))
        elif seg["type"] == "en":
            tasks.append((i, measure_segment(seg["text"], EN_VOICE, rate)))

    durations = [0.0] * len(segments)
    batch_size = 10
    total = len(tasks)

    for batch_start in range(0, total, batch_size):
        batch = tasks[batch_start : batch_start + batch_size]
        results = await asyncio.gather(*[t[1] for t in batch], return_exceptions=True)
        for (idx, _), result in zip(batch, results):
            if isinstance(result, Exception):
                print(f"  Warning: segment {idx} failed ({result}); using fallback", file=sys.stderr)
                text_len = max(len(segments[idx]["text"].split()), 1)
                result = text_len * 0.5
            durations[idx] = result
        print(f"  Measured {min(batch_start + batch_size, total)}/{total} segments")

    return durations


def build_cues(segments: list, durations: list):
    """Build cue objects with global start/end times, absorbing following pauses."""
    cues = []
    offset = 0.0

    for i, seg in enumerate(segments):
        if seg["type"] == "pause":
            offset += seg["seconds"]
            continue

        start = offset
        duration = durations[i]
        offset += duration

        # Absorb any immediately following pauses into this cue so the
        # highlighted sentence stays visible during Feynman silent gaps.
        j = i + 1
        while j < len(segments) and segments[j]["type"] == "pause":
            offset += segments[j]["seconds"]
            j += 1

        end = offset

        cues.append({
            "id": len(cues),
            "start": round(start, 3),
            "end": round(end, 3),
            "text": seg["text"],
            "lang": seg["type"],
            "section": seg["section"] or "",
        })

    return cues, offset


async def main(script_path: str, output_path: str, rate: str):
    script_path = os.path.abspath(script_path)
    output_path = os.path.abspath(output_path)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    title, segments = parse_script(script_path)
    print(f"Title: {title}")
    print(f"Segments: {len(segments)}")
    print(f"TTS rate: {rate}")

    print("Measuring TTS durations from edge-tts boundaries...")
    durations = await measure_all(segments, rate)

    cues, total_duration = build_cues(segments, durations)
    print(f"Cues: {len(cues)}")
    print(f"Total duration: {total_duration:.3f}s")

    output = {
        "version": 1,
        "episodeId": Path(script_path).stem.replace("-script", "").replace("episode-", ""),
        "title": title or "",
        "rate": rate,
        "duration": round(total_duration, 3),
        "cues": cues,
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"Done: {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate per-sentence cue timings for an episode.")
    parser.add_argument("script", help="Path to the episode markdown script.")
    parser.add_argument("output", help="Path to the output cues JSON file.")
    parser.add_argument("--rate", default="+0%", help="edge-tts speech rate (e.g. +0%, +20%).")
    args = parser.parse_args()

    asyncio.run(main(args.script, args.output, args.rate))

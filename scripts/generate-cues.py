#!/usr/bin/env python3
"""
Generate sentence- and word-level cue timings for an episode script.

Reads a markdown script with [ZH], [EN], and [PAUSE N] tags, runs
edge-tts WordBoundary to collect per-word timings, and writes a JSON
cue file aligned to the existing episode MP3.

The spoken parts are generated with edge-tts at +42% rate, then scaled
so the sum of all speech segments plus the fixed [PAUSE] gaps equals
the real MP3 duration.

Dependencies:
  pip install edge-tts
  ffmpeg (system package)

Usage:
  python scripts/generate-cues.py public/episodes/episode-01-script.md \
      public/episodes/episode-01-cues.json \
      public/audio/episode-01.mp3
"""

import asyncio
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

import edge_tts

CN_VOICE = "zh-CN-XiaoxiaoNeural"
EN_VOICE = "en-US-JennyNeural"
TTS_RATE = "+0%"
CONCURRENCY = 6
MAX_RETRIES = 3


@dataclass
class Segment:
    index: int
    type: str  # "zh" | "en" | "pause"
    text: str = ""
    pause_seconds: int = 0


@dataclass
class WordCue:
    text: str
    start: float
    end: float


@dataclass
class SentenceCue:
    index: int
    type: str
    start: float
    end: float
    text: str
    words: List[WordCue]


def parse_script(path: str) -> List[Segment]:
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()

    segments: List[Segment] = []
    for i, raw in enumerate(text.splitlines()):
        line = raw.strip()
        if not line or line.startswith("#") or line.startswith("**") or line == "---":
            continue

        m = re.match(r"\[ZH\]\s*(.+)", line)
        if m:
            segments.append(Segment(index=i, type="zh", text=m.group(1).strip()))
            continue

        m = re.match(r"\[EN\]\s*(.+)", line)
        if m:
            segments.append(Segment(index=i, type="en", text=m.group(1).strip()))
            continue

        m = re.match(r"\[PAUSE\s+(\d+)\]", line)
        if m:
            segments.append(
                Segment(
                    index=i,
                    type="pause",
                    pause_seconds=int(m.group(1)),
                )
            )
            continue

    return segments


def tts_for_segment(seg: Segment) -> edge_tts.Communicate:
    voice = CN_VOICE if seg.type == "zh" else EN_VOICE
    return edge_tts.Communicate(
        seg.text,
        voice,
        rate=TTS_RATE,
        boundary="WordBoundary",
    )


def segment_cache_key(seg: Segment) -> str:
    voice = CN_VOICE if seg.type == "zh" else EN_VOICE
    payload = f"{voice}:{TTS_RATE}:{seg.text}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:24]


def read_cached(cache_dir: Path, seg: Segment) -> Optional[List[WordCue]]:
    key = segment_cache_key(seg)
    path = cache_dir / f"{key}.json"
    if path.exists():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            return [WordCue(w["text"], w["start"], w["end"]) for w in data]
        except Exception:
            return None
    return None


def write_cached(cache_dir: Path, seg: Segment, words: List[WordCue]) -> None:
    key = segment_cache_key(seg)
    path = cache_dir / f"{key}.json"
    data = [{"text": w.text, "start": w.start, "end": w.end} for w in words]
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


async def collect_word_boundaries(
    seg: Segment, sem: asyncio.Semaphore, cache_dir: Path
) -> List[WordCue]:
    """Return relative word cues (in seconds) for a single speech segment."""
    cached = read_cached(cache_dir, seg)
    if cached is not None:
        return cached

    async with sem:
        for attempt in range(1, MAX_RETRIES + 1):
            try:
                communicate = tts_for_segment(seg)
                words: List[WordCue] = []
                async for item in communicate.stream():
                    if item.get("type") == "WordBoundary":
                        offset = item["offset"] / 10_000_000.0
                        duration = item["duration"] / 10_000_000.0
                        words.append(
                            WordCue(
                                text=item["text"], start=offset, end=offset + duration
                            )
                        )
                write_cached(cache_dir, seg, words)
                return words
            except Exception as e:
                print(
                    f"  segment {seg.index} attempt {attempt}/{MAX_RETRIES} failed: {e}"
                )
                if attempt == MAX_RETRIES:
                    write_cached(cache_dir, seg, [])
                    return []
                await asyncio.sleep(attempt * 2)


async def collect_all_word_boundaries(
    segments: List[Segment], cache_dir: Path
) -> List[Optional[List[WordCue]]]:
    sem = asyncio.Semaphore(CONCURRENCY)
    word_results: List[Optional[List[WordCue]]] = [None] * len(segments)

    speech_indices = [i for i, seg in enumerate(segments) if seg.type in ("zh", "en")]
    total = len(speech_indices)

    for batch_start in range(0, total, CONCURRENCY):
        batch_idx = speech_indices[batch_start : batch_start + CONCURRENCY]
        batch_segs = [segments[i] for i in batch_idx]
        batch_words = await asyncio.gather(
            *[collect_word_boundaries(seg, sem, cache_dir) for seg in batch_segs]
        )
        for idx, words in zip(batch_idx, batch_words):
            word_results[idx] = words
        print(f"  boundaries {min(batch_start + CONCURRENCY, total)}/{total}")

    return word_results


def get_mp3_duration(path: str) -> float:
    result = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    return float(result.stdout.strip())


def build_cues(
    segments: List[Segment],
    word_results: List[Optional[List[WordCue]]],
    mp3_duration: float,
) -> List[SentenceCue]:
    total_pause = sum(seg.pause_seconds for seg in segments if seg.type == "pause")

    generated_speech = 0.0
    for i, seg in enumerate(segments):
        if seg.type == "pause":
            continue
        words = word_results[i] or []
        if words:
            generated_speech += words[-1].end

    target_speech = mp3_duration - total_pause
    scale = target_speech / generated_speech if generated_speech > 0 else 1.0

    print(f"MP3 duration: {mp3_duration:.1f}s, total pause: {total_pause}s")
    print(f"Generated speech: {generated_speech:.1f}s, target speech: {target_speech:.1f}s")
    print(f"Speech scale factor: {scale:.4f}")

    cues: List[SentenceCue] = []
    cursor = 0.0
    for i, seg in enumerate(segments):
        if seg.type == "pause":
            cursor += seg.pause_seconds
            continue

        words = word_results[i] or []
        if not words:
            placeholder_end = cursor + 0.05
            cues.append(
                SentenceCue(
                    index=seg.index,
                    type=seg.type,
                    start=cursor,
                    end=placeholder_end,
                    text=seg.text,
                    words=[WordCue(text=seg.text, start=cursor, end=placeholder_end)],
                )
            )
            cursor = placeholder_end
            continue

        raw_end = words[-1].end
        scaled_duration = raw_end * scale
        seg_start = cursor
        seg_end = cursor + scaled_duration
        cues.append(
            SentenceCue(
                index=seg.index,
                type=seg.type,
                start=seg_start,
                end=seg_end,
                text=seg.text,
                words=[
                    WordCue(
                        text=w.text,
                        start=cursor + w.start * scale,
                        end=cursor + w.end * scale,
                    )
                    for w in words
                ],
            )
        )
        cursor = seg_end

    return cues


def serialize_cues(cues: List[SentenceCue], episode_id: str, mp3_duration: float, scale: float) -> dict:
    return {
        "episodeId": episode_id,
        "mp3Duration": round(mp3_duration, 3),
        "speechScale": round(scale, 6),
        "cues": [
            {
                "id": i,
                "type": c.type,
                "start": round(c.start, 3),
                "end": round(c.end, 3),
                "text": c.text,
                "words": [
                    {"text": w.text, "start": round(w.start, 3), "end": round(w.end, 3)}
                    for w in c.words
                ],
            }
            for i, c in enumerate(cues)
        ],
    }


def main():
    if len(sys.argv) not in (3, 4):
        script = sys.argv[0]
        print(f"Usage: python {script} <script.md> <output-cues.json> [<episode.mp3>]")
        sys.exit(1)

    script_path = sys.argv[1]
    output_path = sys.argv[2]
    mp3_path = sys.argv[3] if len(sys.argv) >= 4 else None

    episode_id = Path(script_path).stem.replace("episode-", "").replace("-script", "")
    if mp3_path is None:
        mp3_path = str(Path(script_path).parent.parent / "audio" / f"episode-{episode_id}.mp3")

    print(f"Parsing {script_path}...")
    segments = parse_script(script_path)
    print(f"Found {len(segments)} segments ({sum(1 for s in segments if s.type != 'pause')} speech)")

    cache_dir = Path(tempfile.gettempdir()) / f"commute-english-cues-{episode_id}"
    cache_dir.mkdir(parents=True, exist_ok=True)
    print(f"Cache: {cache_dir}")

    print("Generating word-level timings with edge-tts...")
    word_results = asyncio.run(collect_all_word_boundaries(segments, cache_dir))

    if not Path(mp3_path).exists():
        print(f"MP3 not found at {mp3_path}; using generated duration without scaling")
        mp3_duration = None
    else:
        mp3_duration = get_mp3_duration(mp3_path)

    if mp3_duration is None:
        # Build without scaling.
        mp3_duration = sum(
            (word_results[i] or [])[-1].end if word_results[i] else 0.05
            for i, seg in enumerate(segments)
            if seg.type != "pause"
        ) + sum(seg.pause_seconds for seg in segments if seg.type == "pause")
        scale = 1.0
    else:
        total_pause = sum(seg.pause_seconds for seg in segments if seg.type == "pause")
        generated_speech = sum(
            (word_results[i] or [])[-1].end if word_results[i] else 0.0
            for i, seg in enumerate(segments)
            if seg.type != "pause"
        )
        target_speech = mp3_duration - total_pause
        scale = target_speech / generated_speech if generated_speech > 0 else 1.0

    cues = build_cues(segments, word_results, mp3_duration)

    data = serialize_cues(cues, episode_id, mp3_duration, scale)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    total_duration = max((c.end for c in cues), default=0)
    failed = sum(
        1
        for c in cues
        if len(c.words) == 1 and c.words[0].text == c.text
    )
    print(f"Wrote {len(cues)} cues, total duration ~{total_duration:.1f}s -> {output_path}")
    if failed:
        print(f"Warning: {failed} segments failed and used placeholder timings")


if __name__ == "__main__":
    main()

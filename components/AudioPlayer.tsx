"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import NowPlayingLine from "./NowPlayingLine";
import type { SentenceCue } from "@/lib/cues";

interface AudioPlayerProps {
  src: string;
  title: string;
  artist?: string;
  episodeId: string;
  cues?: SentenceCue[];
  onTimeUpdate?: (currentTime: number) => void;
  onPlayingChange?: (playing: boolean) => void;
}

export interface AudioPlayerRef {
  seek: (time: number) => void;
}

export default forwardRef<AudioPlayerRef, AudioPlayerProps>(
  function AudioPlayer(
    {
      src,
      title,
      artist = "通勤英语 · Commute English",
      episodeId,
      cues = [],
      onTimeUpdate,
      onPlayingChange,
    },
    ref
  ) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [playing, setPlaying] = useState(false);
    const [current, setCurrent] = useState(0);
    const [duration, setDuration] = useState(0);
    const [loaded, setLoaded] = useState(false);
    const storageKey = `playback-${episodeId}`;

    useImperativeHandle(ref, () => ({
      seek: (time: number) => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = time;
        setCurrent(time);
        onTimeUpdate?.(time);
      },
    }));

    useEffect(() => {
      const audio = audioRef.current;
      if (!audio) return;

      const saved =
        typeof window !== "undefined" ? localStorage.getItem(storageKey) : null;
      if (saved) {
        const pos = parseFloat(saved);
        if (!isNaN(pos) && pos > 0) {
          audio.currentTime = pos;
          setCurrent(pos);
        }
      }

      const onLoaded = () => {
        setDuration(audio.duration);
        setLoaded(true);
      };
      const onTime = () => {
        setCurrent(audio.currentTime);
        onTimeUpdate?.(audio.currentTime);
        if (Math.floor(audio.currentTime) % 5 === 0) {
          localStorage.setItem(storageKey, String(audio.currentTime));
        }
      };
      const onEnded = () => {
        setPlaying(false);
        onPlayingChange?.(false);
        localStorage.removeItem(storageKey);
      };
      const onPlay = () => {
        setPlaying(true);
        onPlayingChange?.(true);
      };
      const onPause = () => {
        setPlaying(false);
        onPlayingChange?.(false);
      };

      audio.addEventListener("loadedmetadata", onLoaded);
      audio.addEventListener("timeupdate", onTime);
      audio.addEventListener("ended", onEnded);
      audio.addEventListener("play", onPlay);
      audio.addEventListener("pause", onPause);

      return () => {
        audio.removeEventListener("loadedmetadata", onLoaded);
        audio.removeEventListener("timeupdate", onTime);
        audio.removeEventListener("ended", onEnded);
        audio.removeEventListener("play", onPlay);
        audio.removeEventListener("pause", onPause);
      };
    }, [src, storageKey, onTimeUpdate, onPlayingChange]);

    useEffect(() => {
      if ("mediaSession" in navigator && audioRef.current) {
        const audio = audioRef.current;
        navigator.mediaSession.metadata = new MediaMetadata({
          title,
          artist,
          album: "通勤英语",
        });

        navigator.mediaSession.setActionHandler("play", () => audio.play());
        navigator.mediaSession.setActionHandler("pause", () => audio.pause());
        navigator.mediaSession.setActionHandler("seekbackward", (details) => {
          audio.currentTime = Math.max(
            0,
            audio.currentTime - (details.seekOffset || 10)
          );
        });
        navigator.mediaSession.setActionHandler("seekforward", (details) => {
          audio.currentTime = Math.min(
            audio.duration || Infinity,
            audio.currentTime + (details.seekOffset || 10)
          );
        });
      }
    }, [title, artist]);

    const toggle = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.paused) {
        audio.play();
      } else {
        audio.pause();
      }
    };

    const seek = (value: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = value;
      setCurrent(value);
      onTimeUpdate?.(value);
    };

    const rewind = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = Math.max(0, audio.currentTime - 10);
    };

    const forward = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = Math.min(
        audio.duration || Infinity,
        audio.currentTime + 10
      );
    };

    const format = (s: number) => {
      if (!isFinite(s) || s <= 0) return "00:00";
      const m = Math.floor(s / 60);
      const sec = Math.floor(s % 60);
      return `${m}:${sec.toString().padStart(2, "0")}`;
    };

    return (
      <div className="player">
        <audio ref={audioRef} src={src} preload="metadata" />

        <div className="top">
          <span className="badge">最新一课</span>
          <h2 className="title">{title}</h2>
          <p className="artist">{artist}</p>
        </div>

        <div className="big-button-wrap">
          <button
            onClick={toggle}
            className="big-button"
            aria-label={playing ? "暂停" : "播放"}
          >
            {playing ? (
              <svg viewBox="0 0 24 24" width="64" height="64" fill="currentColor">
                <rect x="5" y="3" width="5" height="18" rx="1" />
                <rect x="14" y="3" width="5" height="18" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="64" height="64" fill="currentColor">
                <path d="M7 4l15 8-15 8z" />
              </svg>
            )}
          </button>
        </div>

        {cues.length > 0 && (
          <NowPlayingLine cues={cues} currentTime={current} playing={playing} />
        )}

        <div className="controls">
          <button
            onClick={rewind}
            className="small-button"
            aria-label="后退10秒"
          >
            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
              <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z" />
            </svg>
            <span>10s</span>
          </button>

          <button
            onClick={forward}
            className="small-button"
            aria-label="前进10秒"
          >
            <span>10s</span>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
              <path d="M12 5V1l5 5-5 5V7c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6h2c0 4.42-3.58 8-8 8s-8-3.58-8-8 3.58-8 8-8z" />
            </svg>
          </button>
        </div>

        <div className="progress-area">
          <input
            type="range"
            min={0}
            max={duration || 1}
            value={current}
            onChange={(e) => seek(Number(e.target.value))}
            className="slider"
            aria-label="进度"
          />
          <div className="times">
            <span>{format(current)}</span>
            <span>{format(duration)}</span>
          </div>
        </div>

        {!loaded && <p className="hint">音频加载中…</p>}

        <style jsx>{`
          .player {
            background: linear-gradient(145deg, #115e59, #0f766e);
            color: #fff;
            border-radius: 24px;
            padding: 20px;
            box-shadow: 0 20px 40px rgba(15, 118, 110, 0.25);
          }
          .top {
            text-align: center;
            margin-bottom: 12px;
          }
          .badge {
            display: inline-block;
            background: rgba(255, 255, 255, 0.18);
            padding: 4px 12px;
            border-radius: 999px;
            font-size: 13px;
            margin-bottom: 8px;
          }
          .title {
            font-size: 18px;
            font-weight: 700;
            margin: 0 0 4px;
            line-height: 1.35;
          }
          .artist {
            margin: 0;
            font-size: 13px;
            opacity: 0.85;
          }
          .big-button-wrap {
            display: flex;
            justify-content: center;
            margin: 16px 0 12px;
          }
          .big-button {
            width: 120px;
            height: 120px;
            border-radius: 50%;
            border: none;
            background: #fff;
            color: #0f766e;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 12px 24px rgba(0, 0, 0, 0.2);
            cursor: pointer;
            transition: transform 0.1s ease;
            -webkit-tap-highlight-color: transparent;
          }
          .big-button:active {
            transform: scale(0.96);
          }
          .controls {
            display: flex;
            justify-content: center;
            gap: 24px;
            margin-top: 16px;
            margin-bottom: 12px;
          }
          .small-button {
            background: rgba(255, 255, 255, 0.14);
            color: #fff;
            border: none;
            border-radius: 14px;
            padding: 10px 18px;
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 15px;
            cursor: pointer;
          }
          .small-button:active {
            background: rgba(255, 255, 255, 0.25);
          }
          .progress-area {
            padding: 0 4px;
          }
          .slider {
            width: 100%;
            height: 10px;
            border-radius: 999px;
            appearance: none;
            background: rgba(255, 255, 255, 0.25);
            outline: none;
          }
          .slider::-webkit-slider-thumb {
            appearance: none;
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background: #fff;
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
          }
          .slider::-moz-range-thumb {
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background: #fff;
            cursor: pointer;
            border: none;
          }
          .times {
            display: flex;
            justify-content: space-between;
            font-size: 13px;
            opacity: 0.85;
            margin-top: 8px;
          }
          .hint {
            text-align: center;
            font-size: 13px;
            opacity: 0.8;
            margin: 12px 0 0;
          }
        `}</style>
      </div>
    );
  }
);

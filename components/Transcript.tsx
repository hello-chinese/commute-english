"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Cue } from "@/lib/episodes";
import styles from "./Transcript.module.css";

interface TranscriptProps {
  cues: Cue[];
  currentTime: number;
  onSeek: (time: number) => void;
  playing: boolean;
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function Transcript({ cues, currentTime, onSeek, playing }: TranscriptProps) {
  const activeId = useMemo(() => {
    let id = -1;
    for (let i = 0; i < cues.length; i++) {
      if (currentTime >= cues[i].start && currentTime < cues[i].end) {
        id = cues[i].id;
        break;
      }
    }
    // If past the last cue, keep the last one active.
    if (id === -1 && cues.length > 0 && currentTime >= cues[cues.length - 1].end) {
      id = cues[cues.length - 1].id;
    }
    return id;
  }, [cues, currentTime]);

  const activeRef = useRef<HTMLLIElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const lastScrolledId = useRef<number | null>(null);

  useEffect(() => {
    if (playing && activeId !== -1 && activeId !== lastScrolledId.current) {
      lastScrolledId.current = activeId;
      const el = activeRef.current;
      if (el && listRef.current) {
        const listRect = listRef.current.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const isFullyVisible = elRect.top >= listRect.top && elRect.bottom <= listRect.bottom;
        if (!isFullyVisible) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }
    }
  }, [activeId, playing]);

  const groups = useMemo(() => {
    const map = new Map<string, Cue[]>();
    for (const cue of cues) {
      const section = cue.section || "正文";
      if (!map.has(section)) {
        map.set(section, []);
      }
      map.get(section)!.push(cue);
    }
    return Array.from(map.entries());
  }, [cues]);

  return (
    <section className={styles.transcript}>
      <h2>课程文稿</h2>
      <p className={styles.hint}>点击任意句子即可跳转到对应位置。播放中高亮句会自动跟随语音。</p>
      <ul className={styles.list} ref={listRef}>
        {groups.map(([section, sectionCues]) => (
          <li key={section} className={styles.group}>
            <h3 className={styles.section}>{section}</h3>
            <ul className={styles.sectionList}>
              {sectionCues.map((cue) => {
                const isActive = cue.id === activeId;
                return (
                  <li
                    key={cue.id}
                    ref={isActive ? activeRef : null}
                    className={`${styles.line} ${isActive ? styles.active : ""} ${
                      cue.lang === "en" ? styles.en : styles.zh
                    }`}
                    onClick={() => onSeek(cue.start)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSeek(cue.start);
                      }
                    }}
                    aria-label={`跳转到 ${formatTime(cue.start)}`}
                  >
                    <span className={styles.time}>{formatTime(cue.start)}</span>
                    <span className={styles.badge}>{cue.lang === "zh" ? "中" : "EN"}</span>
                    <span className={styles.text}>{cue.text}</span>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

"use client";

import { useMemo } from "react";
import { SentenceCue, findCueForTime, findWordForTime } from "@/lib/cues";
import styles from "./NowPlayingLine.module.css";

interface NowPlayingLineProps {
  cues: SentenceCue[];
  currentTime: number;
  playing: boolean;
}

export default function NowPlayingLine({
  cues,
  currentTime,
  playing,
}: NowPlayingLineProps) {
  const cue = useMemo(
    () => findCueForTime(cues, currentTime),
    [cues, currentTime]
  );
  const activeWord = useMemo(() => {
    if (!cue) return -1;
    return findWordForTime(cue, currentTime);
  }, [cue, currentTime]);

  if (!cue) {
    return (
      <div className={styles.line} aria-live="polite">
        <span className={styles.placeholder}>准备开始…</span>
      </div>
    );
  }

  const isEnglish = cue.type === "en";

  return (
    <div className={styles.wrap} aria-live="polite">
      <p className={styles.line}>
        {cue.words.map((word, i) => {
          const highlighted = i === activeWord;
          const past = i < activeWord;
          return (
            <span
              key={i}
              className={`${styles.word} ${
                highlighted ? styles.active : past ? styles.past : styles.future
              }`}
            >
              {word.text}
              {isEnglish && i < cue.words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </p>
    </div>
  );
}

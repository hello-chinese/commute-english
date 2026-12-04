"use client";

import { useRef, useState } from "react";
import AudioPlayer from "@/components/AudioPlayer";
import type { AudioPlayerRef } from "@/components/AudioPlayer";
import Transcript from "@/components/Transcript";
import type { Episode, Cue } from "@/lib/episodes";
import styles from "./page.module.css";

interface EpisodeContentProps {
  episode: Episode;
  cues: Cue[];
}

export default function EpisodeContent({ episode, cues }: EpisodeContentProps) {
  const playerRef = useRef<AudioPlayerRef>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  return (
    <>
      <AudioPlayer
        ref={playerRef}
        src={episode.audio}
        title={episode.title}
        episodeId={episode.id}
        onTimeUpdate={(time) => setCurrentTime(time)}
        onPlayingChange={(p) => setPlaying(p)}
      />

      <section className={styles.info}>
        <h1>{episode.title}</h1>
        <p className={styles.date}>
          {episode.date} · {episode.duration}
        </p>
        <p className={styles.desc}>{episode.description}</p>
      </section>

      <Transcript
        cues={cues}
        currentTime={currentTime}
        playing={playing}
        onSeek={(time) => {
          playerRef.current?.seek(time);
          setCurrentTime(time);
        }}
      />
    </>
  );
}

"use client";

import { useRef, useState } from "react";
import AudioPlayer from "@/components/AudioPlayer";
import type { AudioPlayerRef } from "@/components/AudioPlayer";
import Transcript from "@/components/Transcript";
import { toTranscriptCues, type SentenceCue } from "@/lib/cues";
import type { Episode } from "@/lib/episodes";
import styles from "./page.module.css";

interface EpisodeContentProps {
  episode: Episode;
  cues: SentenceCue[];
}

export default function EpisodeContent({ episode, cues }: EpisodeContentProps) {
  const playerRef = useRef<AudioPlayerRef>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  const transcriptCues = toTranscriptCues(cues);

  return (
    <>
      <AudioPlayer
        ref={playerRef}
        src={episode.audio}
        title={episode.title}
        episodeId={episode.id}
        cues={cues}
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
        cues={transcriptCues}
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

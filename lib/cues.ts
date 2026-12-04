export interface WordCue {
  text: string;
  start: number;
  end: number;
}

export interface SentenceCue {
  id: number;
  type: "zh" | "en";
  start: number;
  end: number;
  text: string;
  words: WordCue[];
}

export interface CueData {
  episodeId: string;
  mp3Duration?: number;
  speechScale?: number;
  cues: SentenceCue[];
}

export async function loadCues(episodeId: string): Promise<CueData | null> {
  switch (episodeId) {
    case "01": {
      const data = await import("@/public/episodes/episode-01-cues.json");
      return data.default as CueData;
    }
    default:
      return null;
  }
}

export function findCueForTime(
  cues: SentenceCue[],
  time: number
): SentenceCue | null {
  if (!cues.length) return null;
  if (time <= cues[0].start) return cues[0];
  if (time >= cues[cues.length - 1].end) return cues[cues.length - 1];

  for (const cue of cues) {
    if (time >= cue.start && time <= cue.end) {
      return cue;
    }
  }
  // During a gap (e.g. a [PAUSE] that is not itself a cue), show the previous line.
  let previous: SentenceCue | null = cues[0];
  for (const cue of cues) {
    if (time < cue.start) break;
    previous = cue;
  }
  return previous;
}

export function findWordForTime(cue: SentenceCue, time: number): number {
  for (let i = 0; i < cue.words.length; i++) {
    const w = cue.words[i];
    if (time >= w.start && time <= w.end) {
      return i;
    }
    if (i === 0 && time < w.start) return -1;
    if (i > 0 && time > cue.words[i - 1].end && time < w.start) return i - 1;
  }
  if (time >= cue.words[cue.words.length - 1]?.end) return cue.words.length - 1;
  return -1;
}

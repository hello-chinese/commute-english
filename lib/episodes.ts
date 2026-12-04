export interface Cue {
  id: number;
  start: number;
  end: number;
  text: string;
  lang: "zh" | "en";
  section: string;
}

export interface CueFile {
  version: number;
  episodeId: string;
  title: string;
  rate: string;
  duration: number;
  cues: Cue[];
}

export interface Episode {
  id: string;
  title: string;
  date: string;
  duration: string;
  audio: string;
  description: string;
  cues: string;
  transcript: { time: string; text: string }[];
}

export const episodes: Episode[] = [
  {
    id: "01",
    title: "第1课 · 通勤复习：I'm / You're / It's / I like / I want / this / that / What's up?",
    date: "2026-12-03",
    duration: "约 32 分钟",
    audio: "/audio/episode-01.mp3",
    description:
      "本期在通勤路上复习过去一周学过的 7 个核心块：I'm / You're / It's、I like / I want、this / that，以及 What's this / What's that / What's up?。全程用中文讲解，英文举例，穿插 6–8 秒留白，让你可以开口跟读或回答。",
    cues: "/episodes/episode-01-cues.json",
    transcript: [
      { time: "00:00", text: "开场：这期怎么听、怎么练。" },
      { time: "01:30", text: "英语是结果先行：先抛核心词，再补背景。" },
      { time: "03:30", text: "I'm / I am：状态、身份、位置。" },
      { time: "07:30", text: "You're：对方的版本。" },
      { time: "10:45", text: "It's：天气、时间、事物、事情的万能块。" },
      { time: "15:00", text: "I like：态度，后接名词或 -ing 动作。" },
      { time: "18:30", text: "I want：目标，后接名词或 to 动作。" },
      { time: "22:00", text: "this / that：近处与远处。" },
      { time: "25:30", text: "What's this / that / up? How much / What time？" },
      { time: "29:00", text: "慢速跟读、常见坑提醒、迷你情景剧。" },
      { time: "31:00", text: "通勤路上自问自答与核心回顾。" },
    ],
  },
];

export function getEpisode(id: string): Episode | undefined {
  return episodes.find((e) => e.id === id);
}

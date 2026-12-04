import Link from "next/link";
import { episodes, getEpisode, type Cue } from "@/lib/episodes";
import { notFound } from "next/navigation";
import EpisodeContent from "./EpisodeContent";
import styles from "./page.module.css";

import cueData from "@/public/episodes/episode-01-cues.json";

export function generateStaticParams() {
  return episodes.map((ep) => ({ id: ep.id }));
}

export default async function EpisodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ep = getEpisode(id);
  if (!ep) notFound();

  return (
    <main className={styles.episodePage}>
      <Link href="/" className={styles.back}>
        ← 返回首页
      </Link>

      <EpisodeContent episode={ep} cues={cueData.cues as Cue[]} />
    </main>
  );
}

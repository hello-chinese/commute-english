import Link from "next/link";
import { episodes, getEpisode } from "@/lib/episodes";
import { loadCues } from "@/lib/cues";
import { notFound } from "next/navigation";
import EpisodeContent from "./EpisodeContent";
import styles from "./page.module.css";

export function generateStaticParams() {
  return episodes.map((ep) => ({ id: ep.id }));
}

export default async function EpisodePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ep = getEpisode(id);
  if (!ep) notFound();

  const cueData = await loadCues(id);

  return (
    <main className={styles.episodePage}>
      <Link href="/" className={styles.back}>
        ← 返回首页
      </Link>

      <EpisodeContent episode={ep} cues={cueData?.cues ?? []} />
    </main>
  );
}

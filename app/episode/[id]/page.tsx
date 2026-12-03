import Link from "next/link";
import AudioPlayer from "@/components/AudioPlayer";
import { episodes, getEpisode } from "@/lib/episodes";
import { notFound } from "next/navigation";
import styles from "./page.module.css";

export function generateStaticParams() {
  return episodes.map((ep) => ({ id: ep.id }));
}

export default function EpisodePage({ params }: { params: { id: string } }) {
  const ep = getEpisode(params.id);
  if (!ep) notFound();

  return (
    <main className={styles.episodePage}>
      <Link href="/" className={styles.back}>
        ← 返回首页
      </Link>

      <AudioPlayer src={ep.audio} title={ep.title} episodeId={ep.id} />

      <section className={styles.info}>
        <h1>{ep.title}</h1>
        <p className={styles.date}>
          {ep.date} · {ep.duration}
        </p>
        <p className={styles.desc}>{ep.description}</p>
      </section>

      <section className={styles.transcript}>
        <h2>课程要点 / 文稿</h2>
        <ul>
          {ep.transcript.map((item, idx) => (
            <li key={idx}>
              <span className={styles.time}>{item.time}</span>
              <span className={styles.text}>{item.text}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

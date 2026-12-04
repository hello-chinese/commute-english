import Link from "next/link";
import AudioPlayer from "@/components/AudioPlayer";
import { episodes } from "@/lib/episodes";
import { loadCues } from "@/lib/cues";
import styles from "./page.module.css";

export default async function HomePage() {
  const latest = episodes[0];
  const cueData = await loadCues(latest.id);

  return (
    <main className={styles.home}>
      <header className={styles.header}>
        <h1>通勤英语</h1>
        <p>每天通勤路上，听一课、开一次口。</p>
      </header>

      <section className={styles.today}>
        <AudioPlayer
          src={latest.audio}
          title={latest.title}
          episodeId={latest.id}
          cues={cueData?.cues ?? []}
        />
      </section>

      <section className={styles.tips}>
        <h3>本期怎么听</h3>
        <ul>
          <li>戴上耳机，点击大圆按钮即可开始。</li>
          <li>听到问题时大声回答，6–8 秒后会给出参考答案。</li>
          <li>下次打开会自动从上次位置继续播放。</li>
          <li>锁屏时也能看到课程标题和控制按钮。</li>
        </ul>
      </section>

      <section className={styles.archive}>
        <h3>往期课程</h3>
        <ul className={styles.list}>
          {episodes.map((ep) => (
            <li key={ep.id}>
              <Link href={`/episode/${ep.id}`} className={styles.card}>
                <div className={styles.epTitle}>{ep.title}</div>
                <div className={styles.meta}>
                  {ep.date} · {ep.duration}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className={styles.footer}>
        <p>为 大大 威 定制 · 通勤路上轻松学英语</p>
      </footer>
    </main>
  );
}

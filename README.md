# 通勤英语 · Commute English

为 大大 威 打造的通勤英语网站。每天通勤路上听一课，用中文讲清楚核心块，用英文开口练习。

🔗 在线地址：https://commute-english.vercel.app（部署后生效）

## 这是什么？

- **移动优先**：首页直接显示当天最新课程，有一个很大的播放/暂停按钮。
- **断点续播**：自动记录每节课的播放位置到 localStorage，下次访问自动续播。
- **锁屏/通知控制**：使用 Media Session API，手机锁屏也能看到标题和控制按钮。
- **同步文稿**：单节课页面显示完整文稿，播放时高亮并自动滚动到当前句子，停顿期间也保持高亮，方便跟读。
- **点击跳转**：点击文稿中的任意句子，音频会跳转到对应位置。
- **课程文稿**：每节课都有中文讲解要点与英文例句。
- ** Feynman 式留白**：音频中预留 6–8 秒停顿，让你在路上开口回答。

## 技术栈

- Next.js 16 + React + TypeScript
- 静态导出（`output: 'export'`），适合 Vercel 免费 Hobby 计划
- 音频使用 edge-tts 生成，ffmpeg 合成为 64 kbps 单声道 MP3

## 本地运行

```bash
# 1. 克隆仓库
git clone https://github.com/hello-chinese/commute-english.git
cd commute-english

# 2. 安装依赖
npm install

# 3. 运行开发服务器
npm run dev

# 4. 打开 http://localhost:3000
```

## 构建并本地预览

```bash
npm run build
npx serve dist
```

## 部署到 Vercel（免费 Hobby 计划）

1. 打开 [Vercel Dashboard](https://vercel.com/dashboard) 并登录。
2. 点击 **Add New... → Project**。
3. 在 Import Git Repository 里选择 `hello-chinese/commute-english`，点击 **Import**。
4. 保持默认设置：
   - Framework Preset：Next.js
   - Build Command：`npm run build`
   - Output Directory：`dist`
5. 点击 **Deploy**。大约 1–2 分钟后即可访问。
6. Vercel 会自动分配一个 `*.vercel.app` 域名。如需自定义域名，在 Project Settings → Domains 里添加。

> 注意：Hobby 计划的单文件上限为 100 MB。本站的音频文件约为 15 MB（64 kbps 单声道 MP3），完全在限制内。

## 如何添加新的一期课程？

1. **写脚本**：在 `public/episodes/episode-XX-script.md` 里写课程脚本。格式如下：

   ```markdown
   # 标题

   ## 第一段 · 标题

   [ZH] 中文讲解
   [EN] English example
   [PAUSE 7]
   ```

   可用标签：
   - `[ZH] 中文`：用中文语音朗读
   - `[EN] English`：用英文语音朗读
   - `[PAUSE 秒数]`：生成 N 秒静音
   - `[TITLE] 标题`：覆盖音频标题

2. **生成音频**：

   ```bash
   # 需要 edge-tts 和 ffmpeg
   pip install edge-tts
   python3 scripts/generate-audio.py public/episodes/episode-02-script.md public/audio/episode-02.mp3
   ```

   脚本会自动使用：
   - 中文：`zh-CN-XiaoxiaoNeural`
   - 英文：`en-US-JennyNeural`
   - 输出：64 kbps 单声道 MP3

3. **生成同步文稿时间轴**：

   ```bash
   python3 scripts/generate-cues.py public/episodes/episode-02-script.md public/episodes/episode-02-cues.json
   ```

   这会使用 edge-tts 的 `SentenceBoundary` 元数据，计算每一句的开始/结束时间，并自动把紧跟的 [PAUSE] 停顿合并到前一句的显示区间，让“留白”期间句子保持高亮。

4. **登记课程**：在 `lib/episodes.ts` 里添加一条记录：

   ```typescript
   {
     id: "02",
     title: "第2课 · 标题",
     date: "2026-12-04",
     duration: "约 35 分钟",
     audio: "/audio/episode-02.mp3",
     cues: "/episodes/episode-02-cues.json",
     description: "课程简介",
     transcript: [
       { time: "00:00", text: "开场" },
       // ...
     ],
   }
   ```

5. **构建并提交**：

   ```bash
   npm run build
   git add .
   git commit -m "添加第2期课程"
   git push
   ```

   Vercel 会自动重新部署。

## 项目结构

```
app/                    # Next.js App Router 页面
  page.tsx              # 首页（最新课程 + 大播放器）
  episode/[id]/         # 单节课页面
    page.tsx            # 页面入口
    EpisodeContent.tsx  # 播放器 + 同步文稿（client component）
components/
  AudioPlayer.tsx       # 大按钮播放器（localStorage + Media Session API）
  Transcript.tsx        # 同步高亮文稿，支持点击跳转
lib/
  episodes.ts           # 课程数据
public/
  audio/                # MP3 音频
  episodes/             # 课程脚本（Markdown）+ 同步时间轴 JSON
scripts/
  generate-audio.py     # edge-tts + ffmpeg 音频生成脚本
  generate-cues.py      # 从脚本生成句子级时间轴 JSON
```

## 第一课在哪里？

- 音频：`public/audio/episode-01.mp3`
- 脚本：`public/episodes/episode-01-script.md`
- 课程数据：`lib/episodes.ts`

第一期复习了过去一周学过的 7 个核心块：I'm / You're / It's / I like / I want / this / that / What's up?，时长约 32 分钟。

## 版权与使用

本项目为私人学习用途，无商业授权。请勿将生成的 TTS 音频用于商业发布。

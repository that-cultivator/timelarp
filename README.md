# Time Larpers

**Study in public.** A local-first social productivity app for students who record real focus sessions as timelapses, make them look good with customizable on-screen widgets, export them with a Time Larpers watermark, and share the work — plus the honest statistics behind it.

This is a complete, working front-end prototype. It runs entirely in your browser: no backend, no accounts server, no paid APIs, no environment variables.

---

## Quick start

Requirements: **Node.js 18+** and a modern browser (Chrome or Edge recommended) with a camera or webcam for the recording flow.

```bash
npm install
npm run dev
```

Open **http://localhost:5173**.

Other scripts:

```bash
npm run typecheck   # strict TypeScript check
npm run build       # typecheck + production build into dist/
npm run preview     # serve the production build locally
```

### Try it in 60 seconds

1. On the welcome screen, press **Enter the demo as Maya Chen** (or sign in with `maya@timelarpers.app` / `focus123`).
2. On **Record**, press **Start camera**, check the overlays, and press **Start recording**. Wait a few seconds, then **Stop & compose**.
3. In the **Editor**, press **Export with watermark** (it encodes in real time), then **Download video** and/or **Publish to feed**.
4. Open **Statistics** → every number, chart and streak updates from your real sessions. Press **Share card** to design and download a 1080×1350 PNG.
5. Refresh the page: your account, sessions, posts and videos are still there. Go to **Settings → Reset data** to restore the seeded demo.

You can also create a brand-new local account from the welcome screen — it starts with zero sessions and honest empty states everywhere.

---

## What's inside

| Area | Route | What it does |
| --- | --- | --- |
| Welcome / Auth | `/auth` | Sign in, create a local account, one-click demo, prefilled demo credentials. |
| Home / Feed | `/` | For-you and following feeds, autoplaying video, like / save / comment, share-a-session composer, daily focus sidebar. |
| Explore | `/explore` | Search across sessions, subjects and students; filter by subject category; trending, fresh, long-haul and student sections. |
| Recording Studio | `/studio` | Real `getUserMedia` camera capture, live widget overlay editing, capture interval / output FPS / resolution / mirror controls, pause & resume, frame-by-frame timelapse stitching, pending drafts. |
| Video Editor | `/editor/:draftId` | Preview the raw take with live DOM overlays or the exported film, edit widgets, title & caption, choose export quality, export a watermarked video, download it, publish it to the feed. |
| Statistics | `/statistics` | All-time focus, today / week / month, sessions, averages, current & longest streak, 14-day area chart, 8-week bars, subject doughnut, recent activity, manual session logging. |
| Share cards | modal from Statistics / Profile | Session, day, week, month and streak cards in Paper / Ink / Clay templates, rendered live on a 1080×1350 canvas, downloaded as a real PNG, with native file sharing when the browser supports it. |
| Profile | `/profile`, `/profile/:userId` | Own and other students' profiles: timelapses, saved collection (own only), achievements unlocked from real stats, follow / unfollow, activity-card sharing. |
| Post detail | `/post/:postId` | Full post with comments, author card and related sessions in the same subject. |
| Notifications | `/notifications` | All / unread / per-type filters, mark one or all as read, opens the related post or profile. |
| Settings | `/settings` | Profile editing (avatar upload, initials, bio, interests, unique username), recording & feed defaults, local data overview, reset, logout. |

The desktop layout keeps a persistent editorial sidebar (logo, Home, Explore, prominent Record, Statistics, Notifications, Profile, Settings). On phones it becomes a compact top bar (notifications + settings) plus a bottom tab bar with a raised Record button.

### Page-by-page notes

- **Recording Studio** captures frames from the camera onto an offscreen canvas at your chosen interval, compresses each as JPEG, and only stitches them when you stop. A take is not saved until stitching finishes.
- **Editor** overlays widgets and the watermark onto the raw take inside a canvas + `MediaRecorder` pipeline. The exported file is a separate blob stored in IndexedDB; the raw take is preserved. Changing overlays or quality after an export invalidates that export so what you download or publish always matches what you see.
- **Statistics** is calculated from stored sessions only. Short sessions (under a minute) are shown in seconds rather than rounded down to "0m".
- **Share cards** draw every number from the same stats helpers. Periods with no sessions say so instead of inventing data. Native sharing (`navigator.share` with files) only appears when the browser actually supports it; otherwise the UI explains that you can download the PNG.

### Widgets

Available overlays: digital clock, session timer, elapsed duration, focus duration, study streak, subject name, custom text, session statistics and date.

- Add, remove, select, hide, drag and resize widgets directly on the camera preview (design space 1280×720).
- Style presets: Solid, Paper, Clay, Outline, Ghost; custom text and background colors; text size; opacity.
- The same widget model and drawing code (`src/lib/widgets.ts`) is used for the DOM preview and for the canvas video export, so what you position is what gets rendered.
- Widget config is saved with each draft, so pending takes pick up where you left off.

### Recording pipeline (what is real)

1. **Camera**: `navigator.mediaDevices.getUserMedia` with graceful messages for denied permission, missing camera, busy camera and unsupported browsers.
2. **Capture**: the live `<video>` frame is cover-cropped to 1280×720 or 1920×1080 on a canvas, optionally mirrored, and encoded to a JPEG blob at each interval tick. Widgets and the watermark are **not** baked into these raw frames.
3. **Compose**: `composeTimelapse` draws the captured frames back onto a canvas at the chosen output FPS, records it with `MediaRecorder` (`canvas.captureStream`) in real time, and patches WebM duration with `fix-webm-duration`. Progress reflects frames actually drawn.
4. **Export**: `exportWatermarkedVideo` plays the raw take through a canvas in real time, draws every visible widget (with runtime values that advance with real elapsed session time) and the `TIME LARPERS` watermark, records the result, and returns a `{ blob, width, height, durationSec, mimeType }` stored in IndexedDB.
5. **Download / Publish**: downloads use the stored blob; publishing requires an export and creates a real post pointing at the exported blob.

There is no pre-rendered video, fake progress bar or simulated export anywhere. The seeded community posts use short royalty-free stock clips (see credits) and are clearly separate from your own recordings.

---

## Local-first architecture

- **Stack**: React 18, Vite 6, TypeScript (strict), Tailwind CSS 3, React Router 6, Zustand 5, Recharts, Lucide icons, IndexedDB, Canvas 2D, MediaRecorder, `fix-webm-duration`, `date-fns`.
- **State**: a single Zustand store (`src/store/useAppStore.ts`) holds users, session, posts, comments, likes, saves, follows, notifications, sessions, recordings metadata, drafts and preferences. It writes a plain snapshot to IndexedDB (`time-larpers` → `kv` → `app-state`) with a short debounce and on `pagehide` / `visibilitychange`.
- **Video blobs**: raw takes and exports are stored separately in IndexedDB (`recordings` store) and read back as Blobs. Object URLs are recreated from those blobs and revoked when no longer needed (`useRecordingUrl`).
- **Seeded community**: the first run creates the demo account plus seven other students, their sessions, sample posts, comments, follows and notifications. These are real records in your local database; deleting site data or using **Reset data** rebuilds them.
- **No network calls at runtime** beyond loading the app's own assets.

### Prototype authentication — please read

Authentication is intentionally local and simple: accounts live in IndexedDB and passwords are stored and compared as plain text inside your browser. There is no server, email verification, password recovery or security boundary. Anyone with access to this browser profile can read the data. This is fine for a prototype demo and **must not** be used for real accounts. Everything auth-related is in one place in `src/store/useAppStore.ts`.

Demo credentials: `maya@timelarpers.app` / `focus123`.

### What is seeded vs. computed

- **Computed from real stored data**: focus totals, session counts, averages, daily/weekly/monthly focus, current & longest streaks, subject splits, charts, active days, recent activity, achievements, profile stats for every user, and every share card.
- **Seeded community numbers**: `guestLikes` / `guestSaves` on posts and `communityFollowers` on mock students are static background counters representing "the rest of campus". Your own likes, saves and follows are stored locally and added on top. Notifications are seeded and then updated as you read them.

---

## Project structure

```
src/
  App.tsx                 Routes, auth guards, boot splash
  main.tsx                Entry point + font imports
  index.css               Design tokens, base styles, semantic utility classes
  constants.ts            Subjects, activities, capture/export options, milestones, defaults
  config/branding.ts      Name, wordmark, watermark text, demo credentials, optional logo URLs
  types/index.ts          Domain types
  lib/
    db.ts                 IndexedDB helpers (state snapshot + recording blobs)
    seed.ts               Demo account, community, posts, sessions, notifications
    stats.ts              Focus statistics, streaks, date ranges, session summaries
    widgets.ts            Widget library, layout math, runtime values, canvas drawing, watermark
    media.ts              Camera helpers, composeTimelapse, exportWatermarkedVideo, compose errors
    shareCard.ts          Share card data builders + 1080×1350 canvas renderer
    tokens.ts             JS color palette shared with Recharts / canvas
    avatar.ts, utils.ts   Avatar generator, formatting and validation helpers
  store/useAppStore.ts    Zustand store: auth, social, sessions, drafts, prefs, persistence
  hooks/                  useRecordingUrl, usePageTitle
  components/
    layout/               AppShell, Sidebar, MobileTopBar, MobileNav, PageHeader, Brand
    ui/                   Button, Avatar, SubjectBadge, Modal, Drawer, Toast, Tabs, Toggle, EmptyState
    widgets/              WidgetLayer (drag/resize), WidgetPanel (add/style), WatermarkOverlay
    social/               PostCard, PostComposer, CommentsDrawer, FollowButton
    video/                FeedVideo
    productivity/         LogSessionModal
    share/                ShareCardStudio
  pages/                  Feed, Explore, Studio, Editor, Statistics, Profile, PostDetail,
                          Notifications, Settings, Auth, NotFound
public/
  avatars/                Eight illustrated avatars (DiceBear Notionists)
  samples/                Ten stock study clips + poster images for seeded posts
  favicon.svg
```

### Handy extension points

- **Branding**: edit `src/config/branding.ts`. Drop real logo files in `public/brand/` and set `logoUrl` / `logoMarkUrl`.
- **Colors & type**: CSS variables in `src/index.css`, Tailwind theme in `tailwind.config.js`, JS tokens in `src/lib/tokens.ts`.
- **Subjects, activities, capture options, milestones, export qualities**: `src/constants.ts`.
- **A backend**: the store actions (`enterDemo`, `login`, `register`, `toggleLike`, `addSession`, `publishDraft`, …) are the seams to swap for API calls. Video blobs would move to object storage behind `putRecordingBlob` / `getRecordingBlob`.

---

## Browser support & troubleshooting

- **Camera & recording** need a secure context: `http://localhost` works during development; any other host needs HTTPS. Use a current Chrome, Edge or Firefox. Safari's `canvas.captureStream` / `MediaRecorder` support varies, so recording and export may not work there.
- Export and compose happen in **real time** because they use `MediaRecorder`. A 6-second clip takes roughly 6 seconds to normalize across the raw take, export and download.
- Recording is **video only** — no microphone audio is requested.
- If the camera is busy or blocked, the studio shows a specific message and a **Try again** button; nothing is recorded until the camera is live.
- Exported formats depend on the browser (`video/webm` in Chromium and Firefox; MP4 where supported). Both are handled by the download flow.
- **Data lives in this browser profile.** Private/incognito windows and clearing site data remove accounts, posts and video blobs. Very large or numerous recordings can hit browser storage quotas; the app reports storage errors in the shell and in Settings when a write fails.
- If the page is refreshed mid-recording, the unsaved take is lost; finished drafts are kept and shown on the Studio page. The app warns before leaving while recording.
- The first load needs the local assets in `public/`; no external font or image CDNs are required at runtime.

---

## Assets & credits

- **Avatars**: illustrated avatars from [DiceBear](https://www.dicebear.com/) (Notionists style), stored locally as SVG.
- **Sample clips**: ten short study clips from [Mixkit](https://mixkit.co/) (free stock video license), bundled under `public/samples/` with matching poster frames for the seeded community posts. They are used only as demo content for other students' posts.
- **Fonts**: Manrope, Instrument Serif and JetBrains Mono, self-hosted via `@fontsource` packages (SIL Open Font License).
- **Icons**: [Lucide](https://lucide.dev/) (ISC License).
- **Branding**: the Time Larpers wordmark and clock mark are temporary typographic/geometric placeholders defined in code.

---

## Scope & known limitations

- Single-browser, single-profile prototype: there is no real multi-device sync, no server-side moderation, and "other students" are seeded community members in your local database.
- No audio recording, no trimming timeline, no drag-to-reorder multiple clips — the editor focuses on overlay styling, watermarking, exporting and publishing one take.
- Notifications for new likes/comments from seeded users are not generated live; the notification list reflects the seeded set plus read state.
- The feed is intentionally a curated local prototype (no pagination or infinite scroll) with a finite set of seeded posts plus anything you publish.

Built as a hands-on prototype of Time Larpers — the work is the content.

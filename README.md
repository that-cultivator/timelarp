# TimeLarp

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/galacticzenpai/timelarp?quickstart=1)

**Proof of focus, sped up.** A local-first social productivity app for students who record real focus sessions as timelapses, make them look good with customizable on-screen widgets, export them with a TimeLarp watermark, and share the work — plus the honest statistics behind it.

This is a complete, working front-end prototype. It runs entirely in your browser: no backend, no accounts server, no paid APIs, no environment variables.

---

## Quick start

Requirements: **Node.js 18+** and a modern browser (Chrome or Edge recommended) with a camera or webcam for the recording flow.

### GitHub Codespaces (nothing to install)

1. Click **Open in GitHub Codespaces** above, or open the repo on GitHub and choose **Code → Codespaces → Create codespace on main**.
2. Wait for the one-time `npm ci` install to finish.
3. In the Codespaces terminal, run `npm run dev` and open the forwarded **5173** URL.

The forwarded URL is HTTPS, so browser camera permissions are available. Study sessions and recordings live in the browser's local IndexedDB for that Codespace URL — they do not follow you to another Codespace.

### Run locally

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

1. On the welcome screen, press **Enter the demo as Maya Chen** (or sign in with `maya@timelarp.app` / `focus123`).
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
| Explore | `/explore` | Search across sessions, subjects and students; filter by subject category; trending, fresh, long-haul and student sections. Your own posts get a subtle vermilion outline and lift. |
| Recording Studio | `/studio` | Full-screen, camera-app-style studio: real `getUserMedia` capture, HUD overlay editing on the live frame, capture interval / output FPS / resolution / camera chips, pause & resume, frame-by-frame timelapse stitching, pending drafts. |
| Video Editor | `/editor/:draftId` | Preview the raw take with live DOM overlays or the exported film, edit widgets, title & caption, choose export quality, export a watermarked video, download it, publish it to the feed. |
| Statistics | `/statistics` | All-time focus, today / week / month, sessions, averages, current & longest streak, 14-day area chart, 8-week bars, subject doughnut, recent activity, manual session logging. |
| Share cards | modal from Statistics / Profile | Session, day, week, month and streak cards in Paper / Ink / Vermilion templates, rendered live on a 1080×1350 canvas, downloaded as a real PNG, with native file sharing when the browser supports it. |
| Profile | `/profile`, `/profile/:userId` | Own and other students' profiles: timelapses, saved collection (own only), achievements unlocked from real stats, follow / unfollow, activity-card sharing, and a composable avatar studio. |
| Post detail | `/post/:postId` | Full post with comments, author card and related sessions in the same subject. |
| Notifications | `/notifications` | All / unread / per-type filters, mark one or all as read, opens the related post or profile. |
| Settings | `/settings` | Profile editing — build an avatar from character, hair, outfit and extras elements, or upload a photo / use initials — plus recording & feed defaults, local data overview, reset, logout. |

The desktop layout keeps a persistent editorial sidebar (logo, Home, Explore, prominent Record, Statistics, Notifications, Profile, Settings). On phones it becomes a compact top bar (notifications + settings) plus a bottom tab bar with a raised Record button.

### Brand & design system

- Identity follows **Identity Board v2.1**: cream `#FFFBF5` paper, warm ink `#181412`, vermilion `#D9381E`, teal `#0F766E`, heavy rounded outlines.
- Type: **Unbounded** for display, **Recursive** for UI/body, **Spline Sans Mono** for HUD labels and timers (self-hosted via Fontsource).
- Logo lockups, marks and favicon live in `public/brand/`; strings and demo credentials live in `src/config/branding.ts`.
- Design tokens are mirrored in `src/index.css` (CSS variables) and `src/lib/tokens.ts` (canvas / charts / share cards).
- `src/components/ui/Select.tsx` is the shared custom dropdown (animated popup, keyboard navigation, check marks) with a hidden native select fallback for labels and automation.

### Page-by-page notes

- **Recording Studio** is a full-screen camera-app surface: a 16:9 live viewfinder with HUD corner brackets, top status bar (REC timer, drafts, widgets), shutter row (start / pause / resume / stop & compose / mirror), a settings strip of custom chips (interval, FPS, resolution, camera), and a details + overlays panel (desktop side panel, mobile bottom sheet). It captures frames from the camera onto an offscreen canvas at your chosen interval, compresses each as JPEG, and only stitches them when you stop. A take is not saved until stitching finishes.
- **Editor** overlays widgets and the watermark onto the raw take inside a canvas + `MediaRecorder` pipeline. The exported file is a separate blob stored in IndexedDB; the raw take is preserved. Changing overlays or quality after an export invalidates that export so what you download or publish always matches what you see.
- **Statistics** is calculated from stored sessions only. Short sessions (under a minute) are shown in seconds rather than rounded down to "0m".
- **Share cards** draw every number from the same stats helpers. Periods with no sessions say so instead of inventing data. Native sharing (`navigator.share` with files) only appears when the browser actually supports it; otherwise the UI explains that you can download the PNG.
- **Avatars** are built from layered SVG elements (face shape, skin tone, hair style & colour, outfit style & colour, hats, eyewear, accessories, backdrop). The config is stored on the user and saved as an SVG data URL so it renders consistently in the DOM, share cards and exports.

### Widgets

Available overlays: digital clock, session timer, elapsed duration, focus duration, study streak, subject name, custom text, session statistics and date.

- Add, remove, select, hide, drag and resize widgets directly on the camera preview (design space 1280×720).
- Style presets: Solid, Paper, Vermilion, Outline, Ghost; custom text and background colors; text size; opacity.
- The same widget model and drawing code (`src/lib/widgets.ts`) is used for the DOM preview and for the canvas video export, so what you position is what gets rendered.
- Widget config is saved with each draft, so pending takes pick up where you left off.

### Recording pipeline (what is real)

1. **Camera**: `navigator.mediaDevices.getUserMedia` with graceful messages for denied permission, missing camera, busy camera and unsupported browsers.
2. **Capture**: the live `<video>` frame is cover-cropped to 1280×720 or 1920×1080 on a canvas, optionally mirrored, and encoded to a JPEG blob at each interval tick. Widgets and the watermark are **not** baked into these raw frames.
3. **Compose**: `composeTimelapse` draws the captured frames back onto a canvas at the chosen output FPS, records it with `MediaRecorder` (`canvas.captureStream`) in real time, and patches WebM duration with `fix-webm-duration`. Progress reflects frames actually drawn.
4. **Export**: `exportWatermarkedVideo` plays the raw take through a canvas in real time, draws every visible widget (with runtime values that advance with real elapsed session time) and the `timelarp` HUD watermark, records the result, and returns a `{ blob, width, height, durationSec, mimeType }` stored in IndexedDB.
5. **Download / Publish**: downloads use the stored blob; publishing requires an export and creates a real post pointing at the exported blob.

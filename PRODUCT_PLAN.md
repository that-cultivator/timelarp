# TimeLarp — Brand & Product Master Plan

> **"Strava for Study & Deep Work — Proof of Effort, Sped Up."**

---

## 1. Brand Identity & Personality

- **Name:** **TimeLarp** (2 syllables: *Time-Larp* — zero competing apps found in category)
- **Tagline:** *Proof of focus, sped up.*
- **Social Catchphrase / Usage:** *"TimeLarp your study"*, *"Just TimeLarp'd 4 hours"*, *"Check my TimeLarp"*
- **Core Ethos:** **100% Human Effort, Zero AI Slop.** A physical, proof-of-work social network where students, aspirants, and creators turn distraction into visible, shareable momentum.
- **Visual Identity:**
  - **Palette:** Deep Obsidian (`#0B0D12`), Slate Surface (`#141821`), Electric Amber/Lime HUD (`#F59E0B` / `#10B981`), Crisp White (`#F8FAFC`).
  - **Signature HUD / Watermark (The "Strava Map" Equivalent):**
    - Sped-up study time-lapse video
    - Live-ticking **real-time equivalent clock** (`03:42:10 • 24x`)
    - **Relatable Comparison Fact** (*"In 3h 42m, you could fly from Delhi to Dubai—you just invested it in Organic Chemistry."*)
    - Clean `TimeLarp` badge optimized for **WhatsApp Status** & **Instagram Stories/Reels**.

---

## 2. Target Audience & Expansion Path

1. **Beachhead (Phase 1):** Competitive exam aspirants & serious students (JEE, NEET, UPSC, GATE, CA) who study alone, battle doomscrolling, and crave visible proof of daily effort.
2. **Expansion (Phase 2–3):** College students, remote professionals, indie builders, and anyone replacing passive social media scrolling with an authentic, motivating social network.

---

## 3. Product Roadmap

### Phase 1: MVP (Web App — Phone Camera & Laptop Webcam)
- **Account & Cross-Device Web Camera:** Works directly in mobile or desktop browsers using phone camera or laptop webcam.
- **On-Screen Equivalent Time HUD:** Displays real elapsed time, speedup factor, and active task label.
- **Task & Daily Ledger:** Log subjects/tasks; view daily, weekly, best-day, best-week, and best-score history.
- **Distraction & Time Alerts:** Gentle phone vibration or flashlight pulse when you get distracted or hit time milestones.
- **Strava-Style Export:** 1-tap export of watermarked time-lapse video + equivalent clock + comparison fact for **WhatsApp** and **Instagram**.
- **Friend Circle:** Add close friends to view each other's daily time-lapses and study logs.

### Phase 2: Social Network & Squads
- **Study Groups & Focus Rooms:** Join friend squads, host live study calls, and share feeds.
- **Custom Friend-Designed Competitions:** Friends design their own rules, timelines, and team vs. team challenges.
- **Consistency Boosts & Graphs:** Visual heatmaps, streaks, and personal-best milestones without toxic burnout.

### Phase 3: Deep AI & Premium Tier
*(Free during initial trial/testing; core camera, feed & exports remain free for students.)*
- **AI Focus Verification & Privacy:** Vision AI detects active study vs. phone-pickup/idle time and auto-blurs faces or sensitive notes/screens before sharing.
- **AI Recovery & Focus Plans:** Analyzes missed hours and patterns to generate structured recovery schedules and quantify what your effort is equivalent to.
- **Pro / Niche Features (Paid):** Deep tracking analytics, AI hand/posture & angle insights, HD/custom export overlays, unlimited cloud archive.

---

## 4. Technical Architecture (Vibe-Coded Web Stack)
- **Frontend:** Next.js / React + Tailwind CSS (responsive mobile & desktop web app)
- **Camera & Time-Lapse Engine:** Browser `MediaDevices.getUserMedia()` + HTML5 Canvas HUD compositor + `MediaRecorder` / WebCodecs for client-side time-lapse export
- **Backend & Auth:** Supabase (Auth, Postgres daily ledger, Storage for reels, Realtime for squads)
- **AI Layer:** Client-side / lightweight Vision AI for privacy blur & distraction detection + LLM for structured recovery plans and comparison facts

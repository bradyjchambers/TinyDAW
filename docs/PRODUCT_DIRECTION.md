# Product Direction & UX Plan (v1)

> **Owner:** Brady (non-coder, product driver, here to have fun and learn agentic coding).
> **Status:** Direction agreed 2026-12-25. Supersedes the "market positioning" framing of the earlier cloud review.
> **Where to start:** In a new agent session, paste the prompt in §7.

---

## 1. What this app is

> **A fun, browser-based beat and song sketchbook. Make cool drum beats and synth leads, arrange them into a full song (intro → verse → chorus → bridge → outro), and go as deep as you like. You never need to understand sound engineering.**

- **Who it's for:** people like the owner. They played with Ableton once and liked it, they aren't DAW users and they aren't engineers.
- **Not trying to be:** a market leader, a pro DAW, an EDM sample-pack competitor or a live-coding IDE.
- **Position:** between *"pocket groovebox"* and *"groovebox that writes code"*. Strudel is the engine that makes it work in a browser. Its code is an **optional peek**, not the main feature.

### Design principles (use these to break ties)
1. **Fun first.** Making noise should be quick: sound within 10 seconds of opening the app.
2. **Simple by default, deep on demand.** You never *have* to touch advanced controls. They're one click away when you want them.
3. **Musical words, not engineering words.** "Brightness" rather than "LPF cutoff", "Space" rather than "orbit/room". Engine words appear only in Deep mode or the Code peek.
4. **Song sections are the main feature.** Building a full song from sections is what the app does best, so make it the star.
5. **One name per thing,** everywhere (UI, Help, README, code comments).

---

## 2. What the review found (summary)

1. **Four products stacked together:** a Strudel GUI, a beginner groovebox, a mini-DAW and an EDM toolkit. None is the main one, so every screen asks you to be all four.
2. **Inconsistent naming:** the same thing has 2–3 names (see §4).
3. **Too much at once:** about 20 top-bar controls, an 8-tab sound panel, and engine jargon (`stack()`, `ORB`, `CYC`) on the main screen.
4. **Brand mismatch:** the coffeehouse crêpe-and-cigarette logo doesn't relate to music.
5. **Content risk:** the "Sandstorm 2000 — Darude Sandstorm Remake" factory project recreates a copyrighted melody.
6. **Keep these strengths:** song sections and Song mode, Trial (try sounds in context), Fill Rests recording, undo/redo, accessibility, and the compiler.

---

## 3. Name

The owner is open to renaming; "TinyDAW" was a placeholder. It isn't a DAW, so a name that says *beats + songs + fun* fits better. Candidates (owner picks, or keeps TinyDAW):

| Name | Feel |
|---|---|
| **Beatsketch** | Sketchbook for beats; matches the warm "notebook" brand |
| **Loopyard** | Playful; loops growing into songs |
| **Grooveboard** | Says what it is |
| **Pocket Studio** | Friendly, small, complete |

Renaming is cheap and can be done at any phase. Don't let it block anything.

---

## 4. One vocabulary (Phase 1 target)

| Use this | Retire | Meaning |
|---|---|---|
| **Track** | Frame | One instrument row (Drums, Bass, Lead…) |
| **Pattern** | — | The notes/hits in a track's loop |
| **Section** | Snapshot, Block, "Mix" | A saved arrangement of all tracks (Intro, Chorus…) |
| **Song** | Song Strip | Sections in order, played start to finish |
| **Sound** panel | Sound Designer, Shape, Studio Dock | Knobs for the selected track |
| **Jam** | Perform Mode, Play Dock, Focus Stage | Play live with keys/pads/MIDI (one surface, with a full-screen toggle) |
| **Library** | Explorer, Sound Library | Browse sounds |
| **Code** | Live Code Drawer | Optional peek at the Strudel code |
| **Help** | Producer Guide | Help |

---

## 5. Phased plan

Each phase ends the way the Overhaul did: `npm run build` and `npm test` pass, goldens are updated only on purpose, and a **plain-English click-through checklist** with **browser screenshots** goes to the owner for approval.

### Phase 0 — Visual pass on the real UI (local, with browser)
- Run the dev server, open it in the browser, and screenshot at 1366 and 1920 px: main screen, Jam, Sound panel, Song mode, Help, Settings.
- Compare the screenshots against §2 and add any new findings to this doc (§8 log).

### Phase 1 — Clarity
- Apply the §4 vocabulary everywhere: UI labels, aria-labels, Help, README, `OVERHAUL.md` §3.
- Merge the two `PerformModeView` placements into **one Jam surface** with a full-screen toggle.
- Remove the Sandstorm remake; replace it with an original trance starter.
- Brand: remove the cigarette and food motif. Keep the warm palette and recast it as a **sketchbook/notebook** look. Rename palette tokens to neutral names.

### Phase 2 — Simple by default
- Add an **Easy / Deep** switch, defaulting to Easy.
  - **Easy:**
    - top bar is Play, BPM, Key, Undo/Redo, Jam, Song, Help, Share;
    - tracks show the step grid plus 4–6 musically named macros;
    - engine words are hidden.
  - **Deep:** everything that exists today.
- Turn engine jargon on the main surface into plain words (or hide it in Easy).
- **First run** opens a near-empty starter with a 3-step coach: *tap a kick pattern → add a lead → save it as "Verse"*.

### Phase 3 — Song sections as the main feature
- Sections get **friendly preset names and colors**: Intro, Verse, Chorus, Bridge, Drop, Outro.
- Make "Build a song" a clear, visible flow: save section → drag into the Song row → press Play Song.
- One-click **"Make a variation"** of a section (e.g. Chorus → Chorus 2 with drums thinned or a fill).
- Keep the existing EDM recipes (Breakdown / Build / Drop), renamed in plain words.

### Phase 4 — Intro sandboxes
- Replace the dense factory songs with **6–8 short starter sandboxes**, each teaching one idea in under 2 minutes:
  1. Your first beat
  2. Add a bassline
  3. A catchy lead
  4. Chords that sound good
  5. Make an intro and a chorus
  6. Play it as a song
  7. *(optional)* Peek at the code
- The current genre projects can stay available as **"Examples"**.

### Phase 5 — Code as an optional peek
- Keep the Code panel closed by default. When it's open, highlight the line for the selected track.
- Keep strudel.cc import/export under Share.

---

## 6. Out of scope (for now)
- Market and growth work, community launch, monetization.
- Audio tracks, a mixer, plugins (real DAW features).
- Tidal Cycles integration (parked; revisit after Phase 5).

---

## 7. Prompt to start a local agent session

Copy everything inside the box into a new Antigravity conversation on your local machine, opened on this repo:

```text
Read docs/PRODUCT_DIRECTION.md in this repo. It is the agreed product direction and
phased UX plan for this app (written in an earlier cloud session).

I'm a non-coder and I'm doing this for fun and to learn agentic coding, so explain
what you're doing in plain language as you go.

Start with Phase 0:
1. Install dependencies and start the dev server.
2. Open the app in the browser and take screenshots of the main screen, Jam, the
   Sound panel, Song mode, Help, and Settings at 1366px and 1920px wide.
3. Compare what you see with §2 of the doc, add new findings to the §8 log, and
   show me the screenshots with a short summary.

Then propose a concrete task list for Phase 1 and wait for my approval before
changing code. Work on a branch per phase, keep `npm run build` and `npm test`
green, and give me a plain-English click-through checklist at the end of each phase.
```

---

## 8. Evolution log

| Date | Change |
|---|---|
| 2026-12-23 | Cloud UI/UX review: four-identity diagnosis, vocabulary drift, density, brand and content risks. |
| 2026-12-25 | Owner direction: fun, easy, browser-based; between "pocket groovebox" and "groovebox that writes code"; song sections are the main feature; open to rename; drop the cigarette; short intro sandboxes. Plan rewritten as Phases 0–5. Moving to a local session for browser-based work. |
| 2026-12-25 | Phase 0 visual pass in Chrome (`1366×768` & `1920×1080`, 14 screenshots: Main, Sound/Filter, Song mode, Jam dock, Jam Focus, Help, Settings) — full report & images in [`docs/phase-0/PHASE_0_VISUAL_AUDIT.md`](./phase-0/PHASE_0_VISUAL_AUDIT.md). Confirmed all §2 issues live (20 top-bar controls, 8-tab Sound panel, dual Jam surfaces, §4 vocabulary drift across UI/aria/Help, crêpe+cigarette logo in header/Help/favicon, `Sandstorm 2000` in project dropdown). **New live findings:** (1) At 1366px, top bar overflows (`1477px` in `1368px`) and clips **`Code`**, **`Settings`**, and **`Help`** completely off-screen. (2) At 1366×768, 16 drum steps wrap onto two rows (`10+6`), pushing `909 Drum Rack` to `<3` visible lanes and clipping the bottom of its `VOL` knob inside a tall empty header box; at 1920×1080 all 16 steps sit cleanly on one row. (3) In Song mode at 1366px, only 4 of 6 blocks (`20B` of `32B`) fit with no obvious scroll cue, and the add button says `+ Block`; all 6 fit at 1920px. (4) Library `★ BEST FIT` sorts obscure `Ajkpercusyn` first alphabetically ahead of `TR-909`/`TR-808`. (5) Even at 1920px, project name (`Berlin 909 Peak Tec...`) and drum lane labels (`hh · Closed H`, `oh · Open Ha`) truncate. (6) Settings heading exposes code syntax `CUSTOM SAMPLE PACKS (SAMPLES())`, and Filter tab exposes `LPF CUT`/`LPF RES`/`ACID ENV`/`HPF CUT`/`BPF CUT` below friendly macro `TONE`. (7) Jam Focus looks clean and fun, though `1–4` pads read `Empty` and labels say `PLAY` / `? Audition note` / `Track Mix`. (8) Console: `0` JS errors, `1` DevTools issue (`33` form fields missing `id`/`name`). |
| 2026-12-25 | Independent review of Phase 0 screenshots → [`docs/phase-0/INDEPENDENT_REVIEW.md`](./phase-0/INDEPENDENT_REVIEW.md). New bugs: body-level horizontal scroll at 1366px when dialogs open, `★ BEST FIT` = 71/71 kits, near-empty drum Source tab, idle black visualizer. Key recommendation: model the whole app on Jam Focus with a **`Make · Jam · Song` mode switcher** (replaces docked Jam + most of the Easy/Deep toggle). Revised order: P1 Clarity + laptop fit (incl. rename to **Beatsketch**, quiet empty steps, beat grouping, simple default project), P2 Three modes, P3 Song mode, P4 Sandboxes, P5 Code peek. Phase 1 task list in §6 of the review, awaiting owner approval. |
| 2026-12-25 | Phase 1 (`phase-1-clarity`) complete: renamed UI/title/Help/README/logo/favicon to **Beatsketch** with new sketchbook emblem (notebook + 4 step squares + waveform) & neutral palette token names (`Terracotta`, `Warm Gold`, `Sage`, `Warm Ochre`, `Warm Cream`); unified §4 vocabulary across UI & `OVERHAUL.md` §3; separated rhythm role colors from terracotta (terracotta reserved for transport/record/errors); added simple 2-track **Start here** default project and replaced `proj_sandstorm` with original A-minor uplifting trance **Neon Horizon (Uplifting Trance)**; fixed 1366px top-bar overflow (0px), added `Loop`/`Grid` labels & `⋯` tools menu (Click, MIDI, Meter/Mode), hid idle visualizer, prevented body horizontal scroll when dialogs open; single-row 16-step drum lanes at 1366px & 1920px with compact track headers (no `VOL` clipping), quiet dot empty steps, 4-step beat grouping, plain name big (`sans`) / code token small (`mono`); curated Library `★ BEST FIT` shortlist of 8 familiar drum kits sorted first and removed duplicate `EDM Presets`; added `id`/`name` to all form fields (0 missing); verified `npm run build`, `npm test` (28/28 files, 296/296 tests), 0 console errors, and 7 fresh screenshots in [`docs/phase-1/screenshots/`](./phase-1/screenshots/). |
| 2026-12-25 | Phase 2 (`phase-2-three-modes`) complete: added top-level **`Make · Jam · Song`** mode switcher and removed docked Jam (one unified full-screen Jam mode); moved Master Volume & Tap Tempo into the `⋯` Tools menu; Library now closed by default in Make mode (opens via Library button, rail, `Browse Library`, or `/`); tucked the 8 sound tabs behind **More sound controls** so the default Make view shows only the 6 macros in a compact Sound panel (`135px` tall); added dedicated full-screen **Song** mode (`SongModeView`) with a proportional timeline (bar lengths scaled visually, click block name to jump into Make, cycle `2B→4B→8B→16B`, reorder/duplicate/remove, live playhead, and left Sections palette); simplified Make's `SongStrip` into a pure **Sections** picker (removed dual-meaning Loop/Song toggle); rewrote **Help** as a 3-step Quick Start with keyboard shortcuts collapsed; verified `npm run build`, `npm test` (28/28 files, 296/296 tests), 0px horizontal overflow at 1366px across all views, 0 console errors, 0 missing form-field `id`/`name`, and 8 screenshots in [`docs/phase-2/screenshots/`](./phase-2/screenshots/). |
| 2026-12-25 | Phase 3 (`phase-3-song-mode`) complete: added friendly color-coded section presets (**Intro, Verse, Chorus, Bridge, Drop, Outro**) when saving or relabeling sections in both Song mode and Make mode (replacing the old "Snapshot" default); added one-click **Make a variation** (`Chorus` → `Chorus 2` with a drum turnaround fill, hi-hat groove twist, and subtle bass/synth lift); rewrote recipe buttons in plain English (**Quiet break**, **Build tension**, **Big drop**) with plain-word descriptions; enabled **drag-from-palette** and **drag-to-reorder** with insertion indicators and a dashed drop zone on the Song timeline alongside a 3-step guided flow (`1. Save a section → 2. Drag into timeline → 3. Press Play Song`); refined Song palette cards into a clean 2-row layout so full names like `Breakdown` and `Peak Drop` never truncate at `1366px`; verified `npm run build`, `npm test` (29/29 files, 301/301 tests, including new `sectionPresets.test.ts`), 0px horizontal overflow at `1366px` across all views, 0 console errors, 0 missing form-field `id`/`name`, and 6 screenshots in [`docs/phase-3/screenshots/`](./phase-3/screenshots/). |
| 2026-12-25 | Phase 4 (`phase-4-intro-sandboxes`) complete: added 7 short, deterministic 2-minute intro sandboxes in [`src/data/introSandboxes.ts`](../src/data/introSandboxes.ts) (**1. Your first beat**, **2. Add a bassline**, **3. A catchy lead**, **4. Chords that sound good**, **5. Intro & chorus**, **6. Play it as a song**, **7. Peek at the code [optional]**) keeping all existing factory projects untouched under **Examples**; fresh browsers now land on **1. Your first beat** (1 Drums track with empty hi-hat spots ready to tap); added a calm single-row `SandboxCoachBanner` with step count, 1-sentence tip, contextual CTA (`Try Jam` / `See in Song` / `Toggle Code`), `Next →`, `All Starters`, and hide button; added `StarterPickerModal` accessible from the banner and **Help** (`2-Min Starters`) grouping all 7 starters and full Examples; `#6` auto-opens **Song** mode and `#7` auto-opens the **Code** drawer while keeping 16 drum steps on one row at `1366px`; verified `npm run build`, `npm test` (30/30 files, 304/304 tests, incl. new `introSandboxes.test.ts` & 50/50 factory goldens), 0px horizontal overflow at `1366px`, 0 console errors, 0 missing form-field `id`/`name`, and 6 screenshots in [`docs/phase-4/screenshots/`](./phase-4/screenshots/). |
| 2026-12-25 | Phase 5 (`phase-5-code-peek`) complete — **v1 roadmap finished**: confirmed **Code** panel stays closed by default; added pure `computeHighlightedCodeLines` helper in [`src/engine/syntaxHighlight.ts`](../src/engine/syntaxHighlight.ts) so the selected track's live Strudel block highlights with its role color, auto-scrolls into view on track switch, and shows a calm `Track: <name>` indicator pill (or muted notice when silent) while preserving knob-hover method learning; collapsed the **Strudel syntax cheat sheet** into a `<details>` block so live code gets full height; renamed the top-bar `Export` dropdown to **`Share`** organized into **`strudel.cc`** (`Copy strudel.cc Link`, `Import strudel.cc URL…`) and **`Project & Audio`** and removed the duplicate `Import URL` button from the Code drawer header; tightened Sandbox 7's coach tip so it never clips at `1366px` when Code is open; verified `npm run build`, `npm test` (30/30 files, 307/307 tests, incl. expanded `syntaxHighlight.test.ts`), 0px horizontal overflow at `1366px`, 0 console errors, 0 missing form-field `id`/`name`, and 5 screenshots in [`docs/phase-5/screenshots/`](./phase-5/screenshots/). |

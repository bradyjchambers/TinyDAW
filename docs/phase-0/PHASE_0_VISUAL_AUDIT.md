# Phase 0 — Visual Audit & Handoff Notes

> **Date:** 2026-12-25  
> **Branch:** `phase-0-visual-audit` (branched from `main` at `1d92e23`, PR #4)  
> **Product plan:** [`docs/PRODUCT_DIRECTION.md`](../PRODUCT_DIRECTION.md)  
> **Audience:** Brady (non-coder, product owner) + an independent UI/CX reviewer before Phase 1 coding begins.  
> **Code changes made in Phase 0:** None — documentation and screenshots only.

---

## 1. Capture Context & Baseline Health

| Check | Result |
|---|---|
| **App URL** | `http://localhost:5173/` (Vite dev server) |
| **Build (`npm run build`)** | Pass (`tsc --noEmit && vite build`) |
| **Tests (`npm test`)** | Pass (**28 test files, 293 tests**) |
| **Console errors / warnings** | `0` JS errors, `0` React warnings |
| **DevTools issues** | `1` issue: *A form field element should have an id or name attribute* (`count: 33`) |
| **Laptop viewport capture (`1366`)** | Actual Chrome viewport: `1368 × 732` |
| **Desktop viewport capture (`1920`)** | Emulated true CSS viewport: `1920 × 1080` (`deviceScaleFactor: 1`) |
| **Default loaded project** | `Berlin 909 Peak Techno` (5 tracks, 5 sections, 6 song blocks = 32 bars) |
| **Top-bar control count** | **20** interactive controls (buttons, selects, inputs, visualizer canvas) |
| **Header overflow at `1368px`** | `scrollWidth: 1477px` vs `clientWidth: 1368px` (**+109px overflow**) |
| **Header overflow at `1920px`** | `scrollWidth: 1920px` vs `clientWidth: 1920px` (**0px overflow**) |

---

## 2. Raw Visual Evidence (All 14 Screenshots)

All captures are unmodified, full-viewport renders (`fullPage: false`). Please draw your own conclusions from the pixels before leaning on the reflections in §4.

### 2.1 Main Screen (default load, `Source` tab open)

**1366px laptop (`1368 × 732`):** Top bar overflows past the right edge (`Code`, `Settings`, `?` clipped off-screen); 16 drum steps wrap onto two rows (`10 + 6`); left track-header column has empty space above the title and clips the bottom of `VOL`.

![Main screen at 1366px](./screenshots/main-1366.png)

**1920px desktop (`1920 × 1080`):** All 20 top-bar controls and all 16 drum steps fit on one row; 3 full tracks (`909 Drum Rack`, `303 Acid Bass`, `Dub Chord Stab`) plus the top of `Hypnotic Techno Arp` are visible.

![Main screen at 1920px](./screenshots/main-1920.png)

---

### 2.2 Sound Panel (`Shape` tab in bottom dock, `Filter` tab active)

**1366px laptop:** Shows 6 macro knobs (`TUNE`, `DECAY`, `TONE`, `PUNCH`, `SPACE`, `LEVEL`), 8 sub-tabs (`Source`, `Envelope`, `Filter`, `Drive`, `Space`, `Modulation`, `Pattern FX`, `Track`), and `Filter` controls (`VOWEL`, `LPF CUT`, `LPF RES`, `ACID ENV`, `ENV DEC`, `HPF CUT`, `BPF CUT`).

![Sound panel (Filter tab) at 1366px](./screenshots/sound-1366.png)

**1920px desktop:** Same 6 macros + 8 tabs with more vertical breathing room in the track list above.

![Sound panel (Filter tab) at 1920px](./screenshots/sound-1920.png)

---

### 2.3 Song Mode (`Song` selected in the top strip)

**1366px laptop:** Displays `32B · 0:57`, 4 visible blocks (`Intro 4B`, `Buildup 4B`, `Drop 8B`, `Breakdown 4B` = 20B), `+ Block`, `Bounce Song`, and `SWING 0%`. Remaining 2 blocks (12B) sit outside the visible width.

![Song mode at 1366px](./screenshots/song-1366.png)

**1920px desktop:** All 6 song blocks (`Intro 4B`, `Buildup 4B`, `Drop 8B`, `Breakdown 4B`, `Buildup 4B`, `Peak Drop 8B` = 32B) fit on one row.

![Song mode at 1920px](./screenshots/song-1920.png)

---

### 2.4 Jam — Docked (`PerformModeView` placement #1)

**1366px laptop:** Docked inside the bottom panel under the `Jam` tab. Shows a 4×4 drum pad grid (top row `1–4` labeled `Empty`), `Arm`, `Mode: Fill Rests`, `Count-in`, `Undo take`, `Trial`, `TAKES None yet`, `KEYS Keyboard`, and a `Focus` expand button.

![Jam docked at 1366px](./screenshots/jam-dock-1366.png)

**1920px desktop:** Same docked Jam layout with wider side margins.

![Jam docked at 1920px](./screenshots/jam-dock-1920.png)

---

### 2.5 Jam — Full-screen Focus (`PerformModeView` placement #2)

**1366px laptop:** Full-stage takeover. Shows `PLAY` badge, `909 Drum Rack · Drums · Key: Free`, `? Audition note`, `Track Mix`, `Exit (Esc)`, a single-row 16-step `LOOP STRIP` with lane switcher (`bd`, `cp`, `hh`, `oh`), 4×4 pads, the 6 macros, and the recording bar.

![Jam Focus at 1366px](./screenshots/jam-focus-1366.png)

**1920px desktop:** Same layout centered inside larger empty side margins.

![Jam Focus at 1920px](./screenshots/jam-focus-1920.png)

---

### 2.6 Help Modal (`Producer Guide & Shortcuts`)

**1366px laptop:** Fills viewport height; text lists `Tracks`, `Studio Dock (Shape · Jam)`, `Focus Stage`, `Sound Library`, `Song Strip`, `Step Inspector`, `Play Dock`, `Play Focus`, `samples()`, `<a b>`, `CC64`, and `strudel.cc/#`. Shows the plate/crêpe/cigarette logo beside the title.

![Help modal at 1366px](./screenshots/help-1366.png)

**1920px desktop:** Same modal with dark backdrop showing the workspace behind it.

![Help modal at 1920px](./screenshots/help-1920.png)

---

### 2.7 Settings Dialog (`Studio Settings`)

**1366px laptop:** Shows `LATENCY CALIBRATION`, `MIDI INPUT`, `RECORDING DEFAULTS` (`Fill Rests`, `1-bar Count-in`), and `CUSTOM SAMPLE PACKS (SAMPLES())`.

![Settings dialog at 1366px](./screenshots/settings-1366.png)

**1920px desktop:** Same centered dialog with generous surrounding space.

![Settings dialog at 1920px](./screenshots/settings-1920.png)

---

## 3. Comparison Against §2 of `PRODUCT_DIRECTION.md`

### 3.1 Confirmed from §2 (observed live)
- **Four products stacked together:** Top bar combines groovebox controls, MIDI/Click, Export/Bounce, and Code toggle; left rail hosts a 71-kit sample browser; center holds Song Strip + multi-lane sequencer; bottom hosts an 8-tab synth designer competing with Jam.
- **Inconsistent naming across UI, aria-labels, and Help:**
  - `Sound Library` (UI) vs `Explorer` (resize aria-label)
  - `Shape` (dock tab) vs `Sound Controls` (aria-label)
  - `Jam` (tab) vs `Play Mode` (aria-label) vs `Focus` (expand button) vs `PLAY` (Focus pill) vs `Play Dock` / `Play Focus` (Help)
  - `Section` (Loop mode button) vs `Block` (Song mode button) vs `Song Strip` (aria-label & Help)
  - `TRACKS` (heading) vs `Frame name` / `Frame role` / `Frame preset` (aria-labels)
  - `Producer Guide & Shortcuts` (button aria-label) vs `Quick Start & Shortcuts` (modal heading)
- **Too much at once + engine jargon:** 20 top-bar controls; 8 Sound tabs; raw tokens on step pads (`bd`, `cp`, `hh`, `oh`, `*2`, `?85`, `:1`, `?75`); Filter tab jargon (`LPF CUT`, `LPF RES`, `ACID ENV`, `HPF CUT`, `BPF CUT`) directly beneath the friendly `TONE` macro (same `lpf` parameter under two names); `~` LFO dots without plain labels; `SAMPLES()` in Settings heading.
- **Brand mismatch:** Porcelain plate + folded crêpe + leaned cigarette + smoke appears in **three** places: top-left header (`BrandLogo.tsx`), Help modal title, and the browser tab favicon (`index.html`).
- **Content risk:** `Sandstorm 2000 (Euro Trance)` (`proj_sandstorm`) is option #2 in the Project dropdown.
- **Strengths worth keeping:** Warm cohesive dark palette; tactile **Jam Focus** stage; clear Song section workflow at 1920px; Fill Rests recording, Trial, Undo/Redo, semantic landmarks, and pure compiler.

### 3.2 New Live Findings (logged in §8 of `PRODUCT_DIRECTION.md`)
1. **1366px top bar clips 3 essential controls off-screen:** `1477px` content width in a `1368px` viewport (+109px overflow) pushes **`Code`**, **`Settings`**, and **`Help`** completely off the right edge.
2. **1366×768 drum steps wrap `10+6` & clip `VOL`:** Every 16-step drum lane wraps onto two rows, making `909 Drum Rack` taller than the ~210px-tall Tracks viewport (fewer than 3 lanes visible) and pushing the left track-header block down so `VOL` is half-clipped with a large empty box above it.
3. **1366px Song mode silently hides 12 of 32 bars:** Only 4 of 6 blocks (`20B`) fit visibly with no obvious scroll indicator; the add button reads `+ Block`.
4. **Library `★ BEST FIT` ordering buries classic kits:** Alphabetical sorting puts obscure 4-hit bank `Ajkpercusyn` first above `Akai / Linn`, `Akai MPC60`, `Roland TR-909`, and `TR-808`.
5. **Minor truncation even at 1920px:** Project dropdown truncates `Berlin 909 Peak Tec...`; drum lane dropdowns truncate `hh · Closed H` and `oh · Open Ha`.
6. **Jam Focus small polish items:** Default kit leaves top-row pads `1–4` labeled `Empty`; header shows `PLAY`, `? Audition note`, and `Track Mix`.
7. **Console / accessibility baseline:** `0` JS errors, `0` React warnings, `1` DevTools issue (`33` form fields missing `id`/`name`).
8. **Help modal density at 1366×768:** Reaches full height and clips partway down the `MINI-NOTATION CHEAT SHEET` until scrolled.

---

## 4. Orchestrator Reflections: Findings vs. Overall Product Goal (§1)

> *These are one orchestrator's initial observations — intentionally framed to leave room for an independent UI/CX reviewer to agree, push back, or propose a better path.*

The product goal in [`PRODUCT_DIRECTION.md` §1](../PRODUCT_DIRECTION.md#1-what-this-app-is) is:

> *"A fun, browser-based beat and song sketchbook. Make cool drum beats and synth leads, arrange them into a full song (intro → verse → chorus → bridge → outro), and go as deep as you like. You never need to understand sound engineering."*

Contrasting the live screenshots against the 5 design principles:

1. **Fun first ("sound within 10 seconds"):**
   - The biggest surprise from Phase 0 is **how good `jam-focus-1366.png` already looks**. It feels tactile, calm, and musical — almost like a standalone pocket groovebox.
   - By contrast, the *actual first screen* (`main-1366.png`) drops a beginner into a dense 5-track techno suite with `10+6` wrapped drum steps, a clipped `VOL` knob, and a 71-kit browser starting on `Ajkpercusyn`.
   - *Open tension:* Even if Phase 1 cleans up naming, first-impression joy still suffers until Phase 2 (Easy mode + near-empty starter) and Phase 4 (short intro sandboxes) land. Is there a small sequencing tweak worth making?

2. **Simple by default, deep on demand:**
   - Right now, **everything is open at once**: 20 top-bar controls, a 280px Library sidebar, a ~290px bottom dock with 8 tabs, and a Song strip — leaving only ~210px of vertical track space on a 1366×768 laptop.
   - At 1920×1080, the horizontal overflow disappears, which may explain why earlier screenshots looked more comfortable than a typical laptop screen actually is.
   - *Open tension:* On `1366×768`, simply *hiding* controls in Easy mode helps enormously — or does the layout shell itself (e.g., Library closed by default, or bottom dock collapsed/shorter by default, or single-row responsive steps) need rethinking?

3. **Musical words, not engineering words:**
   - The screenshots show a split personality: friendly labels (`TONE`, `PUNCH`, `SPACE`, `Fill Rests`) sit right next to engineering words (`LPF CUT`, `LPF RES`, `ACID ENV`, `HPF CUT`, `BPF CUT`, `SAMPLES()`, `bd *2 ?85`). Worse, `TONE` and `LPF CUT` control the *same* underlying filter knob, which can confuse a non-engineer trying to learn.

4. **Song sections as the main feature:**
   - Today, the Song strip is **visually subordinate** — a thin single line wedged between the top bar and the tracks. On 1366px it only shows 4 of 6 blocks (`20B` of `32B`) with no strong visual cue that more of the song exists.
   - *Open tension:* When Phase 3 makes Song sections the star, should the Song timeline earn a taller, more prominent visual role (with colors, clear duration, drag-and-drop), and what gives up vertical pixels at `768px` height to pay for it?

5. **One name per thing:**
   - The naming drift isn't just cosmetic — it breaks mental models for a beginner (e.g. clicking a tab called **`Jam`**, reading an aria label called **`Play Mode`**, clicking **`Focus`** to expand, and seeing a red **`PLAY`** badge on the expanded screen). Unifying this in Phase 1 is clearly high-leverage and low-risk.

---

## 5. Open Questions for an Independent UI/CX Reviewer

If you are reviewing this fresh, please don't feel bound by our draft Phase 1 list below. Helpful things to weigh in on:

1. **What did we miss in the 14 screenshots?** (Visual hierarchy, color contrast/signal-to-noise, affordances, empty states, cognitive load, keyboard/touch clarity, laptop `768px` vertical budget.)
2. **Scope of Phase 1 vs. Phase 2:** Should we keep Phase 1 strictly to *clarity* (names, one Jam surface, replacing Sandstorm, removing cigarette/food brand motif) and leave the 1366px top-bar clipping & `10+6` drum step wrap for Phase 2 — or fix the 1366px clipping/wrap immediately because `Code`, `Settings`, and `Help` are currently unreachable on laptops?
3. **One Jam surface — what should its default home be?** In `jam-dock-1366.png` vs `jam-focus-1366.png`, notice how much calmer and clearer **Focus** is. Should Jam default to full-screen, stay docked with an expand toggle, or become a single mode-switcher (`Build | Jam | Song`)?
4. **Default Library panel state & curation:** Should the Library be collapsed on first load (to give Tracks & Song breathing room), and should `★ BEST FIT` surface familiar kits (`TR-909`, `TR-808`, `LinnDrum`) ahead of obscure alphabetical packs?
5. **Visual direction for the sketchbook/notebook brand:** Keeping the cozy warm dark palette (terracotta, butter gold, sage, warm cream, dark espresso/walnut neutrals) — what simple, music-first logo & visual cues best fit a "beat and song sketchbook"?
6. **Is the Phase 0–5 sequence in `PRODUCT_DIRECTION.md` right**, or would you reorder, split, or trim anything?
7. **Product name (§3):** Any strong recommendation among `Beatsketch`, `Loopyard`, `Grooveboard`, `Pocket Studio`, or keeping `TinyDAW`?

---

## 6. Draft Phase 1 ("Clarity") Task List — *Not Started, Pending Review*

Proposed file-mapped baseline before coding on a new branch (`phase-1-clarity`):

1. **Apply §4 "One Vocabulary" across UI, aria-labels, Help, README, and `OVERHAUL.md` §3**
   - Files: `src/components/TopTransportBar.tsx`, `StudioDock.tsx`, `SongStrip.tsx`, `DeviceChainRack.tsx`, `SoundBrowser.tsx`, `PerformModeView.tsx`, `SceneRack.tsx`, `FrameRow.tsx`, `CodeInspectorDrawer.tsx`, `src/components/ui/HelpModal.tsx`, `src/components/SettingsDialog.tsx` (`SAMPLES()` → plain wording), `README.md`, `docs/OVERHAUL.md`.
2. **Merge the two `PerformModeView` placements in `src/App.tsx` into one Jam surface**
   - Currently rendered twice (docked in `StudioDock` and full-stage takeover). Unify into one Jam surface with a clear full-screen toggle.
3. **Replace `Sandstorm 2000` (`proj_sandstorm`) with an original trance starter**
   - Files: `src/data/factoryProjects.ts`, `src/engine/__tests__/factoryGoldens.test.ts`, `src/engine/__tests__/__snapshots__/factoryGoldens.test.ts.snap` (intentional golden update).
4. **Remove cigarette/food motif & rename coffeehouse palette tokens to neutral sketchbook names**
   - Files: `src/components/ui/BrandLogo.tsx`, `index.html` (inline favicon SVG), `src/theme/palette.ts`, `src/theme/tokens.ts`, `src/styles/tokens.css`, `src/components/StyleLab.tsx`, `README.md`, plus `docs/brand/*` handling. Keep all WCAG contrast tests green.
5. *(Optional, pending review)* Triage 1366px top-bar clipping and/or drum-rack `10+6` wrap / `VOL` clipping now vs. Phase 2.

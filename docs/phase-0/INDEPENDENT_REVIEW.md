# Phase 0 — Independent UI/CX Review

> **Reviewer:** cloud agent (author of the original review and `PRODUCT_DIRECTION.md`).
> **Input:** the 14 screenshots and the report in [`PHASE_0_VISUAL_AUDIT.md`](./PHASE_0_VISUAL_AUDIT.md) (commit `2703d94`).
> **Goal check:** *"A fun, browser-based beat and song sketchbook… you never need to understand sound engineering."*

---

## 1. Verdict in one paragraph

The local audit is accurate, and I agree with all of it. The key insight comes from comparing two screenshots. **`jam-focus-1366.png` already is the product Brady described**: one task on screen, big targets, plain names ("Kick") with the code token underneath ("bd"), and calm space. **`main-1366.png` is the opposite**: every tool open at once, and every element drawn with the same weight of box, border and label. So the fix is less about adding Easy mode on top of the current layout and more about **making the whole app work the way Jam Focus already does: one job on screen at a time.** That leads to a structural recommendation (§4) that changes the order of the phases a little.

---

## 2. What the audit missed (new findings from the pixels)

### 2.1 Bugs
| # | Finding | Evidence |
|---|---|---|
| B1 | **The whole page scrolls sideways when a dialog opens at 1366px.** The logo reads "yDAW" and the Library is cut off, so the +109px header overflow causes body-level horizontal scroll, not just clipped buttons. | `settings-1366.png`, `help-1366.png` (left edge) |
| B2 | **`★ BEST FIT` shows 71 of 71 kits.** If every kit is "best fit", the ranking tells the user nothing (worse than the alphabetical-order problem the audit found). | `main-*.png`, Library footer `BEST FIT 71` |
| B3 | **Drum `Source` tab is nearly empty** (only `SPEED`, `CLIP`). The first tab you see looks broken or unfinished. | `main-1366.png` |
| B4 | **The visualizer is a black empty box while stopped**, which reads as a broken widget in the top bar. | all main screenshots, right of volume |

### 2.2 Visual hierarchy and signal-to-noise
1. **Boxes inside boxes.** A drum step sits 5 containers deep: track card → lanes panel → lane box → step box → LED pill. Everything gets the same border and radius, so nothing stands out.
2. **Empty steps are louder than they need to be.** Each empty step draws a number, an LED, a "+", and the word "empty". The 909 rack alone shows **40+ "empty" labels**. In a sketchbook, empty should be quiet (a faint dot) and filled should be loud.
3. **No beat grouping.** All 16 steps are spaced evenly. Every groovebox shades or gaps steps in groups of 4 (one beat) so you can read "kick on 1, 5, 9, 13" at a glance. This is the cheapest readability win available.
4. **Code token before plain name on steps.** The grid shows **`bd` big, "Kick" small**, but Jam Focus shows **"Kick" big, `bd` small**. Jam has it right; the grid should match.
5. **One color means too many things.** Terracotta is used for Play, filled drum steps, the selected section, Arm/record, active tabs and the "PLAY" pill. When the same red means "playing", "recording", "selected" and "has a hit", none of those meanings stays clear. Keep terracotta for **transport/record only** and use role colors for steps (as bass orange and chord sage already do).
6. **Three typefaces doing overlapping jobs:**
   - Fraunces serif: logo, modal titles.
   - Sans: UI.
   - Monospace: BPM, step numbers, knob values, *and* Jam pad names ("High Tom").

   Rule: **serif = brand moments, sans = all words, mono = numbers and code only.**
7. **Track header wastes its space.** At 1366 the drum header is a tall empty box with the name pushed to the bottom and `VOL` cut off. It also holds **3 dropdowns** (role, preset, kit) that repeat what the Library offers.

### 2.3 Interaction model
1. **The section row changes meaning with the Loop/Song toggle.** In Loop it shows *Sections* (`1 Intro`, `+ Section`). In Song the *same row* becomes *Blocks* with arrows and lengths (`Intro 4B`, `+ Block`). One row, two concepts, swapped by a small toggle. This is the main reason the best feature (song sections) feels complicated.
2. **Two places to choose a sound:** "EDM Presets" in the Library *and* the preset dropdown in the track header. Pick one home.
3. **Top-bar labels were removed but the values remain:** `1B` and `1/16` with no "Loop" or "Grid" label, so they're cryptic to a beginner.
4. **Help is a feature list, not a quick start.** It opens with "10 Musical Roles", "CC64 sustain", "samples()"; a beginner needs three steps and a picture.

### 2.4 What's working (protect it during the rework)
- The **warm palette** looks good and distinctive; it isn't the problem.
- **Jam Focus**: the blueprint for the whole app.
- **Song blocks with bar lengths and a total (`32B · 0:57`)**: the right idea, it just needs room.
- **The 6 macros** (Tune, Decay, Tone, Punch, Space, Level): already in musical words.
- **Settings** is well organized; just tone down the engine words.

---

## 3. Answers to the audit's open questions (§5)

| # | Question | Answer |
|---|---|---|
| 1 | What did we miss? | §2 above, mainly the horizontal-scroll bug, "Best fit = everything", empty-step noise, no beat grouping, and the section row that changes meaning. |
| 2 | Fix the 1366 clipping in Phase 1 or 2? | **Phase 1.** It's a bug, not polish: `Code`, `Settings` and `Help` can't be reached on a laptop and the page scrolls sideways. The drum `10+6` wrap and the empty-step noise are also Phase 1 ("laptop fit"). |
| 3 | Where should Jam live? | **A top-level mode switcher: `Make · Jam · Song`.** Remove the docked Jam entirely; Jam *is* Focus. See §4. |
| 4 | Library default and curation? | **Closed by default in Make mode** (opens on "+ Add Track" or "Change sound"). Order familiar kits first (TR-909, TR-808, LinnDrum, MPC60, DR-110), make "Best fit" a real shortlist of about 6–8, and remove the duplicate EDM Presets list. |
| 5 | Logo and visual cues for "sketchbook"? | A **notebook page with a row of 4 step squares, 2 of them filled in terracotta**, like a beat doodled in a margin. It ties directly to the grid, works at 16px, and pairs with the Fraunces wordmark. Optional: a pencil-line waveform underline. No food, no smoke. |
| 6 | Is the phase order right? | Mostly. Two tweaks in §5: **make the first screen friendly in Phase 1**, and **merge "Easy mode" and "Song as the main feature" into one structural phase built on the 3-mode switcher.** |
| 7 | Name? | **Beatsketch.** It says beats, it says sketchbook (matching the brand), and it doesn't promise a DAW. Rename in Phase 1 alongside the vocabulary pass. |

---

## 4. The structural recommendation: three modes

Instead of showing Library, Tracks, Sections, Sound panel and Jam together and hiding things with an Easy toggle, **give each job its own screen**, like Jam Focus already does:

```
┌ Beatsketch ─ [Make] [Jam] [Song] ─────── ▶ Play  134 BPM  C minor   ↶ ↷  Share  ? ┐
```

| Mode | What's on screen | What's hidden |
|---|---|---|
| **Make** (default) | Tracks with step grids (beat-grouped, quiet empty steps), the selected track's 6 macros underneath, "+ Add Track". A small **section picker** (Intro · Verse · Chorus…) shows which section you're editing. | Library (opens on demand), 8 sound tabs (behind "More sound controls"), Code |
| **Jam** | Today's Jam Focus screen, unchanged apart from naming polish. | Everything else |
| **Song** | A **big, proportional timeline**: blocks sized by bar length, colored by section, drag to reorder, "Play Song" and "Export". The section list sits beside it as a palette you drag from. | Step grids (click a block → jump to Make on that section) |

Why this fits Brady's goals:
- **Fun first:** one thing on screen means less to read before making noise.
- **Simple by default, deep on demand:** depth lives behind clearly named doors ("More sound controls", "Code"), not in an Easy/Deep setting you have to know about.
- **Song is the main feature:** it gets its own full screen instead of a 40px row that changes meaning.
- **It reuses what exists:** Jam Focus is built, the Song blocks are built, the Sound panel is built. This is mostly re-arranging, not new engine work.

The **Easy/Deep switch can then shrink** to a single setting that reveals engine words (`lpf`, `bd`, `?85`) and the Code panel, which is useful for learning Strudel later.

---

## 5. Revised phase order

| Phase | Name | Contents |
|---|---|---|
| **1** | **Clarity + laptop fit** | One vocabulary (§4 of the direction doc) and the **rename to Beatsketch**. Remove the Sandstorm remake. New sketchbook logo and favicon, neutral palette token names. **Fix the 1366 top-bar overflow and horizontal scroll (B1).** Fix the drum `10+6` wrap and `VOL` clipping. **Quiet empty steps, beat grouping every 4, plain name over code token.** Fix "Best fit" (B2) and kit ordering. **Default project = a simple 2-track starter**, keeping the techno suite under Examples. |
| **2** | **Three modes** | `Make · Jam · Song` switcher. Remove the docked Jam. Library closed by default. Sound tabs behind "More sound controls". Help rewritten as a 3-step quick start. |
| **3** | **Song mode** | Proportional timeline, drag-from-palette, friendly section presets (Intro/Verse/Chorus/Bridge/Drop/Outro), "Make a variation", plain-word recipes. |
| **4** | **Intro sandboxes** | 6–8 short starters (unchanged from the direction doc). |
| **5** | **Code peek** | Unchanged. |

---

## 6. Phase 1 task list (ready for approval)

1. **Rename and vocabulary.** "TinyDAW" → "Beatsketch" in the UI, `index.html` title, Help and README. Apply the §4 vocabulary to labels, aria-labels, Help, README and `OVERHAUL.md` §3. *(Keep the repo name and localStorage keys as they are, so saved projects still load.)*
2. **Brand.** New logo and favicon (notebook + 4 step squares). Rename palette tokens neutrally. Keep the WCAG tests green.
3. **Content.** Replace `proj_sandstorm` with an original trance example (intentional golden update). Add a simple 2-track **"Start here"** project and make it the default.
4. **Laptop fit.**
   - Top bar fits in 1366px: add "Loop"/"Grid" labels, move Click/MIDI/visualizer into a "⋯" menu, hide the visualizer when stopped.
   - No body-level horizontal scroll.
   - 16 steps on one row at 1366px; track header without the empty box.
5. **Step grid readability.**
   - Empty step = faint dot.
   - Beat groups every 4 steps.
   - Filled step shows "Kick" big and `bd` small.
   - Terracotta only for transport and record.
6. **Library.** Real "Best fit" shortlist, familiar kits first, remove the duplicate EDM Presets list (keep the track preset dropdown).
7. **Fix the a11y issue.** Give the 33 form fields an `id`/`name`.

**Done when:**
- `npm run build` and `npm test` pass;
- fresh screenshots at 1366 and 1920 match this list;
- Brady gets a plain-English click-through checklist.

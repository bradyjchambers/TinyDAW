# Strudel Studio — Phase P6 User Gate Checklist

Welcome to **Phase P6** of the Strudel Studio overhaul! This phase completes the three specialized engine-backed roles—**Arp**, **Sampler / Breaks**, and **Texture / FX**—with dedicated controls across the Sound Designer, Scene headers, Step Editor pads, Perform Mode, and Trial mode.

Below is your plain-English click-through guide to verify everything works and sounds right.

---

### 1. Arp (Arpeggiator)
* **Create & audition:** Click **+ Add Frame** at the bottom of the Scene and choose **Arp**. Press **Play** if the loop isn't already running.
* **What you should hear & see:** A whole-bar chord step (`Cm ×16` or similar) automatically arpeggiates upward in time with the grid, and the frame header displays a live badge like `ARP · UP · 1×`.
* **Presets to try:** Open the **Preset** dropdown on the Arp frame header and switch between **Pluck Arp**, **Bright Arp**, and **Soft Arp**.
* **Sound Designer controls:** In the **Source** tab (and **Pattern FX** tab), scroll to **Arp Engine** and test:
  * **Direction:** `Up`, `Down`, `Up-Down`, `Down-Up`, `Converge`, `Diverge`, and `Random`.
  * **Rate:** `0.5×`, `1×`, `2×`, `4×` (and turn the **Rate** macro knob at the top of the Sound Designer).
  * **Octaves:** `1 Oct`, `2 Oct`, `3 Oct` to hear the arpeggio span multiple octaves.
  * **Gate knob:** Turn down toward `15%` for short staccato plucks or up toward `100%` for legato notes.
* **Multi-bar progressions:** Set **Loop** in the top bar to `2B` or `4B`, stamp different diatonic chords from the **Step Editor** chord pads on bar 1 and bar 2, and confirm the arpeggiator smoothly follows each chord across the full multi-bar loop.

---

### 2. Sampler / Breaks
* **Create & audition:** Click **+ Add Frame** and choose **Sampler / Breaks**.
* **What you should hear & see:** A sliced break pattern (`SL 0` through `SL 7`) plays across the bar, and the frame header shows `SLICE · 8`. *(Note: If you are offline, it safely falls back to a synth voice with a `sample unavailable` tag.)*
* **Presets to try:** Switch between **Amen Chop**, **Break 125**, and **Tabla Slices** in the frame's **Preset** dropdown.
* **Sound Designer controls:** In the **Source** tab, scroll to **Sampler / Breaks** and test:
  * **Mode:** Switch between **Slice** (triggers slices at their original speed), **Splice** (automatically time-stretches each slice to fit the tempo), and **Chop** (subdivides the loop).
  * **Slices:** Click `4`, `8`, `16`, or `32` (or use the `−` / `+` buttons or **Chop** macro knob) to change how many slices the sample is divided into.
  * **Loop Fit:** Try `Off`, `Fit`, `1B`, `2B`, and `4B` to lock the loop to your project tempo.
  * **Pattern Generators:** Click **1→N**, **N→1**, **Stutter**, and **Shuffle** to instantly generate new break patterns in one undoable step (test **Ctrl+Z** to undo).
* **Step Editor, Perform Mode & Trial:**
  * In the **Step Editor** strip below the Scene, click or drag the **SL 0 .. SL 7** slice pads onto steps to build custom chop patterns.
  * Open **Perform Mode** (`P`) on the Sampler frame to play slices live from the 4×4 pad grid, or press `Tab` on an empty slot to cycle slice candidates in **Trial** mode.

---

### 3. Texture / FX
* **Create & audition:** Click **+ Add Frame** and choose **Texture / FX**.
* **What you should hear & see:** A long atmospheric noise wash with a slow filter sweep across the bar.
* **Presets to try:** Switch between **Vinyl Crackle**, **Wind**, and **Riser** in the frame's **Preset** dropdown.
* **Sound Designer controls:** In the **Source** tab, scroll to **Texture / FX** and test:
  * **Source:** Switch between **Pink**, **White**, **Brown**, and **Crackle**.
  * **Sweep Target:** Switch between **LPF Wash**, **HPF Riser**, and **BPF Band**.
  * **Sweep Period:** Try `1B`, `2B`, `4B`, `8B`, and `16B` to control how slowly the filter sweeps.
  * **Movement macro & Wide Stereo:** Turn the **Movement** macro knob to adjust sweep depth, and toggle **Wide Stereo** for stereo width.
* **Step Editor:** Use the **Pink / White / Brown / Crackle** pads and **Whole Bar** / **Half Bar** quick-stamp pads in the Step Editor strip.

---

### 4. Listening Gate (Your Feedback)
Please listen to each preset above and reply with:
* **`✅`** if it sounds good as-is
* **`❌`** or **`"tweak: ..."`** for any preset that needs ear-tuning (e.g., too bright, too quiet, sweep too fast)

Once you approve this Phase P6 User Gate, we'll merge `overhaul/p6-role-completion` into `main` and move into **Phase P7 — Hardening & open-source readiness**.

<p align="center">
  <img src="docs/brand/tinydaw-logo.jpg" alt="TinyDAW" width="240" />
</p>

# TinyDAW

**TinyDAW** is an open-source, pick-up-and-play browser DAW powered by [`@strudel/web`](https://codeberg.org/uzu/strudel). Build multi-bar loops, play live synths and drum kits over Web MIDI, tweak studio-quality macros and synth parameters, and inspect the live Strudel code one click away.

![TinyDAW brand lockup & header sheet](docs/brand/tinydaw-brand-sheet.jpg)

## Quick Start

- **Windows 1-Click Launch:** Double-click `Launch TinyDAW.bat`.
- **Terminal Launch (Node 20+):**
  ```bash
  npm install
  npm run dev
  ```
- Open **`http://localhost:5173`** in Chrome or Edge (Web MIDI requires Chromium-based browsers).

## Key Capabilities

1. **Role-First Scene & 10 Musical Roles (`src/data/roleCatalog.ts`)**
   - Add **Drums**, **Percussion**, **Bass**, **Lead Synth**, **Chords**, **Pad**, **Arp**, **Sampler / Breaks**, **Texture / FX**, or **Custom** (raw Strudel) frames with one click—each preloaded with starter patterns and presets.
   - **Soft Guardrails:** Roles guide defaults, recommended sounds, and macros without ever locking you out—drop any sound onto any frame.
   - **Multi-Bar Loops & Polyrhythms:** Global `1B / 2B / 4B / 8B` loop lengths and `1/4`–`1/16T` grid resolutions (up to 256 steps per frame), plus per-frame steps-per-bar overrides.
   - **Per-Frame Key & Pitch Input:** Choose **Follow Project**, **Custom** root/scale, or **Free** (chromatic) per melodic frame, and switch between **Notes** (`note(...)`) and **Degrees** (`n(...).scale(...)`).

2. **Explorer Sound Library (`src/components/SoundBrowser.tsx`)**
   - Automatically indexes loaded `felixroos/dough-samples` packs alongside built-in Strudel synths and noise generators, with offline synth-only fallback.
   - Ranks sounds for the selected frame's role (**★ Best fit**, **○ Compatible**, **Other**), supports instant search (`/`), `♥ Favorites`, one-click auditioning, drag-and-drop onto frames or drum lanes, and diatonic chord progressions.

3. **Sound Designer & Signal LFOs (`src/components/DeviceChainRack.tsx`)**
   - **6 Role Macros** at the top of the Sound Designer for immediate hands-on shaping.
   - **8 Full Parameter Tabs:** `Source`, `Envelope` (with live ADSR SVG curve), `Filter` (303-style filter env + vowel formants), `Drive`, `Space` (reverb, delay, orbit bus, `jux(rev)`), `Modulation` (per-knob `~` Signal LFOs), `Pattern FX` (`.fast`, `.slow`, `.rev`, `.palindrome`, `.degradeBy`, `.every`, `.sometimesBy`, `.off`, Euclidean generator), and `Frame`.
   - Role-specific engines for **Arp** (`Up`, `Down`, `Up-Down`, `Down-Up`, `Converge`, `Diverge`, `Random`, rate, octaves, gate), **Sampler / Breaks** (`Slice`, `Splice`, `Chop`, loop fit, 1-click break pattern generators), and **Texture / FX** (noise sources, LPF/HPF/BPF sweeps, stereo width).

4. **Perform Mode, Smart Recording, Trial & Web MIDI (`src/components/PerformModeView.tsx`)**
   - Press `P` (or click **Perform**) for a distraction-free performance takeover with 4×4 drum/slice pads, a 2-octave keyboard, scale degree pads, or diatonic chord pads.
   - **Fill Rests Recording (Default):** Records only into empty slots so existing grooves stay intact, alongside **Overdub** and **Replace** modes, held-note step lengths, CC64 sustain pedal support, and 1-step **Undo Take** (`Backspace` / `Ctrl+Z`).
   - **Non-Destructive Trial:** Press `Tab` on an empty slot and use arrow keys to audition sound/note/slice candidates live in context (`Enter` to keep, `Esc` to cancel).
   - **Latency Calibration:** Built-in 8-click tap test and manual offset slider in **Settings (`⚙`)**.

5. **Snapshots, Live Code, Style Lab & Accessibility**
   - **100-Step Global Undo/Redo** (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`) with knob-drag coalescing.
   - **Snapshots `1–6`:** Capture and recall full project arrangements cleanly.
   - **Live Code Drawer:** Inspect compiled Strudel code, copy/export `.strudel.js`, or switch on **Live Code Override** (`Ctrl+Enter`).
   - **Style Lab (`?lab` or Help → Style Lab):** Live-edit the 5-color design token palette with built-in WCAG contrast checks and theme JSON import/export.
   - **Accessibility:** Semantic landmarks, keyboard-reachable controls and steps, `:focus-visible` outlines, screen-reader live regions for runtime errors, and `prefers-reduced-motion` support.

## Architecture Overview

- `src/engine/compiler.ts`: Pure `compileProject(project)` → Strudel code function (single source of truth for audio).
- `src/engine/strudelRuntime.ts`: `@strudel/web` audio initialization, master headroom trim + limiter, analyser tap, `.webm` `REC` capture, and 50 ms throttled live evaluation.
- `src/state/projectReducer.ts` & `src/state/historyReducer.ts`: Immutable reducer + 100-step undo/redo history with gesture coalescing.
- `src/storage/projectSchema.ts`: Versioned `v3` persistence (`localStorage['tinydaw_project_v3']`) with automatic migration from legacy `tinydaw_project_v2`.
- `src/theme/palette.ts` & `src/theme/tokens.ts`: Token-driven coffeehouse dark theme (`Bistro Ember`, `Golden Crêpe`, `Velvet Smoke`, `Espresso Crema`, `Oat Foam`), verified by 33/33 automated WCAG contrast and no-hardcoded-color tests.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License & Credits

- **License:** Licensed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)** — see [LICENSE](LICENSE).
- **Audio & Pattern Engine:** Powered by [Strudel (`@strudel/web`)](https://codeberg.org/uzu/strudel) (`AGPL-3.0-or-later`) by Felix Roos, Alex McLean, and contributors.
- **Runtime Sample Manifests:** Loaded at runtime from [`felixroos/dough-samples`](https://github.com/felixroos/dough-samples) (no audio samples are redistributed in this repository).
- **UI Libraries:** Built with React (`MIT`) and Lucide icons (`ISC`).
- **Disclaimer:** TinyDAW is an independent open-source interface for Strudel and is not affiliated with or endorsed by any commercial DAW vendor.

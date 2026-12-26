# Beatsketch

**Beatsketch** is a fun, open-source beat and song sketchbook that runs right in your browser, powered by [`@strudel/web`](https://codeberg.org/uzu/strudel). Sketch drum beats and synth lines, arrange them into full songs (Intro → Verse → Chorus → Bridge → Outro), jam live, and peek at the Strudel code whenever you like.

## Quick Start

- **Windows 1-Click Launch:** Double-click `Launch TinyDAW.bat`.
- **Terminal Launch (Node 20+):**
  ```bash
  npm install
  npm run dev
  ```
- Open **`http://localhost:5173`** in Chrome or Edge (Web MIDI requires Chromium-based browsers).

## Key Features

1. **Tracks & 10 Musical Roles (`src/data/roleCatalog.ts`)**
   - Starts with a friendly 2-track **Start here** sketch (Drums + Bass) so you can make noise in seconds.
   - Click **+ Add Track** to add **Drums**, **Percussion**, **Bass**, **Lead Synth**, **Chords**, **Pad**, **Arp**, **Sampler / Breaks**, **Texture / FX**, or **Custom** tracks.
   - Multi-bar loops (`1B`–`8B`), beat-grouped 16-step grids, per-track key options (**Follow Project**, **Custom**, **Free**), and **Notes** / **Degrees** / **Chords** input.

2. **Library (`src/components/SoundBrowser.tsx`)**
   - Live-indexes loaded `felixroos/dough-samples` packs alongside built-in Strudel synths and noise generators, with offline synth-only fallback.
   - Curated **★ Best fit** shortlist with familiar drum kits first (TR-909, TR-808, LinnDrum, MPC60, TR-707, DR-110, DMX, SP-12), instant search (`/`), `♥ Favorites`, drag-and-drop onto tracks, and chord progressions.

3. **Sound Panel (`src/components/DeviceChainRack.tsx`)**
   - **6 Musical Macros** at the top of the **Sound** panel for quick hands-on shaping.
   - Full parameter tabs underneath (`Source`, `Envelope`, `Filter`, `Drive`, `Space`, `Modulation`, `Pattern FX`, `Track`), plus dedicated controls for **Arp**, **Sampler / Breaks**, and **Texture / FX**.

4. **Jam (`src/components/PerformModeView.tsx`)**
   - Play live with a 4×4 drum/slice pad grid, 2-octave keyboard, scale degree pads, or diatonic chord pads — docked or **Full Screen** (`P`).
   - **Fill Rests** recording by default (never overwrites existing hits), **Overdub**, **Replace**, **Trial** ("try-it" candidate auditioning on empty steps), and Web MIDI with latency calibration in **Settings (`⚙`)**.

5. **Sections, Song, Code & Style Lab**
   - **Sections `1–6` & Song mode:** Save sections and arrange them into a full song with bar lengths and total duration.
   - **Undo / Redo:** 100 steps (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`) with knob-drag coalescing.
   - **Code Panel:** Optional peek at the Strudel code (`Code`), copy/download `.strudel.js`, or toggle **Code Override**.
   - **Style Lab (`?lab` or Help → Style Lab):** Live-edit the 5-color warm sketchbook palette (`Terracotta`, `Warm Gold`, `Sage`, `Warm Ochre`, `Warm Cream`) with automated WCAG contrast checks.

## Architecture Overview

- `src/engine/compiler.ts`: Pure `compileProject(project)` → Strudel code function (single source of truth for audio).
- `src/engine/strudelRuntime.ts`: `@strudel/web` audio initialization, master headroom trim + limiter, analyser tap, `.webm` recording capture, and throttled live evaluation.
- `src/state/projectReducer.ts` & `src/state/historyReducer.ts`: Immutable reducer + 100-step undo/redo history with gesture coalescing.
- `src/storage/projectSchema.ts`: Versioned persistence (`localStorage['tinydaw_project_v3']`) with automatic migration from legacy `tinydaw_project_v2` so saved projects keep loading.
- `src/theme/palette.ts` & `src/theme/tokens.ts`: Token-driven dark sketchbook theme verified by automated WCAG contrast and no-hardcoded-color tests.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License & Credits

- **License:** Licensed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)** — see [LICENSE](LICENSE).
- **Audio & Pattern Engine:** Powered by [Strudel (`@strudel/web`)](https://codeberg.org/uzu/strudel) (`AGPL-3.0-or-later`) by Felix Roos, Alex McLean, and contributors.
- **Runtime Sample Manifests:** Loaded at runtime from [`felixroos/dough-samples`](https://github.com/felixroos/dough-samples) (no audio samples are redistributed in this repository).
- **UI Libraries:** Built with React (`MIT`) and Lucide icons (`ISC`).
- **Disclaimer:** Beatsketch is an independent open-source interface for Strudel and is not affiliated with or endorsed by any commercial DAW vendor.

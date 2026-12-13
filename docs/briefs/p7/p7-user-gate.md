# Strudel Studio — Phase P7 User Gate Checklist

Welcome to **Phase P7 — Hardening & Open-Source Readiness**! This final overhaul phase polishes keyboard accessibility, audio/runtime error notifications, empty states, the in-app Producer Guide, and open-source documentation.

Below is your plain-English click-through guide to verify everything.

---

### 1. Keyboard Navigation & Focus Rings
* **What to do:** Click anywhere near the top of the app and press `Tab` repeatedly to move through the **Skip to Scene** link, Top Bar controls, Explorer, Scene step cells, Step Editor pads, and Sound Designer knobs.
* **What you should see:** Every interactive control shows a clear yellow (`Butter`) focus outline.
* **Step & Knob keyboard shortcuts:**
  * On a focused **Step** in the Scene: press `Enter` to select/audition it, or press `M` to mute/unmute it. (`Space` continues to control global Play/Stop!)
  * On a focused **Rotary Knob** in the Sound Designer: press `ArrowUp`/`ArrowRight` or `ArrowDown`/`ArrowLeft` to adjust, `Shift+Arrows` for fine control, `PageUp`/`PageDown` for larger jumps, `Home`/`End` for min/max, and `0` or `Enter` to reset to default.
  * On a knob's `~` LFO button: press `Enter` to open the LFO popover and `Esc` to close it.

### 2. Rewritten Producer Guide (Help Modal)
* **What to do:** Click the **`?`** button in the top-right corner of the Top Bar.
* **What you should see:** The **Producer Guide** accurately describes all **10 musical roles**, **Explorer** (`★ Best fit`, `○ Compatible`, `♥ Favorites`), **Perform Mode (`P`)**, **Fill Rests** recording, **Trial (`Tab`)**, **Multi-bar loops (`1B–8B`)**, the updated **Controls & Shortcuts** grid, and the **Mini-Notation Cheat Sheet** (including `@4` hold length). Click outside the dialog or press `Esc` to close.

### 3. Audio & Runtime Error Toasts
* **What to do:** Open the **Code** drawer (`</> Code`), enable **Live Code Override**, type invalid code (e.g., `brokenFunction(`), and press `Ctrl+Enter`.
* **What you should see:** A persistent **Audio / Pattern Error** notification card appears in the bottom-right corner with a clear message and a keyboard-focusable **Dismiss (`×`)** button. Fix or disable Live Code Override and dismiss the toast.
* **Extras:** If you load the app offline (or click `REC` when playback hasn't started / is empty), a non-intrusive warning toast appears and auto-dismisses after a few seconds (pausing if you hover or focus on it).

### 4. Empty States
* **What to do:**
  * In the **Explorer**, search for `zzzznotfound`: you'll see a helpful message with a **Clear search** button.
  * *(Optional)* Delete frames down to 1 or test an empty Scene state / collapsed Step Editor to confirm clear guidance is shown and the **Perform** button safely disables when no frames exist.

### 5. Open-Source Docs & CI
* **What to check:** Skim [README.md](../../README.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) to verify there are no commercial DAW trademark references and that setup/features match the current v3 workstation.

---

Once you approve this **Phase P7 User Gate**, we'll merge `overhaul/p7-hardening` into `main` to wrap up the overhaul!

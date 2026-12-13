# Contributing to Strudel Studio

Thank you for helping improve **Strudel Studio**! This guide covers local setup, architecture boundaries, and the engineering checks that keep the workstation reliable.

## Prerequisites & Local Setup

- **Node.js 20+** and **npm**
- Install dependencies and start the dev server:
  ```bash
  npm install
  npm run dev
  ```
- Run the full test suite and production build:
  ```bash
  npm test
  npm run build
  ```

## Architecture & Key Boundaries

- **Compiler Purity (`src/engine/compiler.ts`):** `compileProject(project, opts?)` is a pure function with zero DOM, WebAudio, or React dependencies. Any new sound parameter or role behavior must compile deterministically and have unit tests in `src/engine/__tests__/compiler.test.ts`.
- **Factory Golden Snapshots (`src/engine/__tests__/factoryGoldens.test.ts`):** All factory projects have golden compile snapshots. Do not alter factory output unintentionally.
- **State & History (`src/state/projectReducer.ts`, `src/state/historyReducer.ts`):** Project mutations go through typed actions so global 100-step Undo/Redo and drag coalescing work everywhere.
- **Design Tokens Only (`src/theme/`, `src/styles/tokens.css`, `src/styles/studio.css`):**
  - Never hard-code `#hex`, `rgb(...)`, `rgba(...)`, `hsl(...)`, or `hsla(...)` color literals in `src/styles/studio.css`, `src/data/soundCatalog.ts`, or any `.tsx` file under `src/components/`.
  - Always reference semantic CSS variables declared in `src/styles/tokens.css`. This is enforced automatically by `src/styles/__tests__/tokens.test.ts` and WCAG contrast checks in `src/theme/__tests__/tokens.test.ts`.
- **Accessibility & Reduced Motion:**
  - All interactive controls must be keyboard-reachable via `Tab`, preserve visible `:focus-visible` outlines, expose accurate ARIA roles/labels, and respect `prefers-reduced-motion: reduce`.
  - Keep global `Space` reserved for transport Play/Stop outside text inputs.
- **No Commercial DAW Trademarks:** Keep UI copy, documentation, and presets free of third-party DAW brand names or trade dress.

## Pull Request Checklist

1. `npm test` passes with zero failures.
2. `npm run build` (`tsc --noEmit && vite build`) passes cleanly.
3. No hard-coded color literals or unvalidated `localStorage` schema changes.
4. Keep commits focused with clear messages.

## License

By contributing, you agree that your contributions will be licensed under **`AGPL-3.0-or-later`** (matching [LICENSE](LICENSE)).

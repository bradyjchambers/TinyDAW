import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../engine/strudelRuntime', () => ({
  strudelRuntime: {
    getAnalyser: () => null,
    isSoundAvailable: () => true,
  },
}));

import { TopTransportBar } from '../../components/TopTransportBar';
import { compileProject } from '../../engine/compiler';
import { ROLE_IDS, isLaneRole } from '../../engine/frameHelpers';
import { validateProject } from '../../storage/projectSchema';
import { createFactoryProjects } from '../factoryProjects';
import {
  BLANK_PROJECT_ID,
  GENRE_SOUND_PROFILES,
  createBlankCanvasProject,
  createGenreSandboxProjects,
} from '../genreSandboxes';
import { INTRO_SANDBOX_META, createIntroSandboxes } from '../introSandboxes';
import { buildStarterFrame, getPresetById } from '../roleCatalog';

describe('genreSandboxes & blank canvas', () => {
  it('defines all 16 requested genre sandboxes with standard 16-step drum formations', () => {
    const projects = createGenreSandboxProjects();
    expect(projects).toHaveLength(16);
    expect(projects[0].id).toBe('sandbox_genre_house');

    const names = projects.map((p) => p.name);
    for (const expected of [
      'House',
      'Techno',
      'Trance',
      'UK Garage',
      'Drum & Bass',
      'Dubstep',
      'Trap',
      'Future Bass',
      'Hardstyle',
      'Breakbeat',
      'Big Beat',
      'Boom Bap',
      'R&B',
      'Synthwave',
      'Downtempo',
      'Lo-Fi Chill',
    ]) {
      expect(names).toContain(expected);
    }

    for (const proj of projects) {
      expect(proj.genreProfileId).toBeTruthy();
      expect(proj.loopBars).toBe(1);
      expect(proj.grid).toBe('1/16');
      expect(proj.frames).toHaveLength(1);
      expect(proj.frames[0].role).toBe('drums');
      expect(proj.frames[0].lanes?.length).toBeGreaterThanOrEqual(3);
      for (const lane of proj.frames[0].lanes ?? []) {
        expect(lane.cells).toHaveLength(16);
      }

      const validated = validateProject(proj);
      expect(validated.ok).toBe(true);
      if (validated.ok) {
        expect(validated.project.genreProfileId).toBe(proj.genreProfileId);
      }

      const code = compileProject(proj);
      expect(code).toContain('setcpm(');
      expect(code).not.toContain('undefined');
      expect(code).not.toContain('NaN');
    }
  });

  it('maps every instrument role in every genre profile to a valid ROLE_PRESETS entry and creates minimal seeds', () => {
    for (const profile of GENRE_SOUND_PROFILES) {
      for (const role of ROLE_IDS) {
        const presetId = profile.rolePresets[role];
        const preset = getPresetById(presetId);
        expect(preset, `${profile.id}.${role} -> ${presetId}`).toBeDefined();
        expect(preset!.role).toBe(role);

        const frame = buildStarterFrame(role, 1, 1, '1/16', profile.key, {
          genreProfileId: profile.id,
        });
        expect(frame.presetId).toBe(presetId);

        if (role === 'bass' || role === 'lead' || role === 'sampler') {
          const activeCount = (frame.cells ?? []).filter((c) => c.active).length;
          expect(activeCount).toBeLessThanOrEqual(2);
          expect(activeCount).toBeGreaterThanOrEqual(1);
        } else if (role === 'chords' || role === 'pad' || role === 'arp' || role === 'texture') {
          const activeCount = (frame.cells ?? []).filter((c) => c.active).length;
          expect(activeCount).toBe(1);
        } else if (role === 'percussion') {
          const activeHits = (frame.lanes ?? []).reduce(
            (sum, lane) => sum + lane.cells.filter((c) => c.active).length,
            0,
          );
          expect(activeHits).toBeLessThanOrEqual(2);
          expect(activeHits).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  it('creates a truly blank Start from Scratch project that validates, compiles, and spawns empty tracks', () => {
    const blank = createBlankCanvasProject();
    expect(blank.id).toBe(BLANK_PROJECT_ID);
    expect(blank.blankSlate).toBe(true);
    expect(blank.frames).toHaveLength(0);

    const validated = validateProject(blank);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.project.blankSlate).toBe(true);
      expect(validated.project.frames).toHaveLength(0);
    }

    const code = compileProject(blank);
    expect(code).toContain('silence');

    for (const role of ROLE_IDS) {
      const frame = buildStarterFrame(role, 0, 1, '1/16', blank.key, {
        blankSlate: true,
      });
      if (isLaneRole(role)) {
        for (const lane of frame.lanes ?? []) {
          expect(lane.cells.every((c) => !c.active && c.notes.length === 0)).toBe(true);
        }
      } else {
        expect((frame.cells ?? []).every((c) => !c.active && c.notes.length === 0)).toBe(true);
      }
    }

    const customBlank = buildStarterFrame('custom', 0, 1, '1/16', blank.key, {
      blankSlate: true,
    });
    expect(customBlank.customCode).toBe('');
  });

  it('separates Walkthrough Guides from the Project picker and puts Start from Scratch last', () => {
    const genreSandboxes = createGenreSandboxProjects();
    const factoryProjects = createFactoryProjects();
    const introSandboxes = createIntroSandboxes();
    const blank = createBlankCanvasProject();
    const allProjects = [...genreSandboxes, ...factoryProjects, ...introSandboxes, blank];

    const html = renderToStaticMarkup(
      <TopTransportBar
        project={genreSandboxes[0]}
        factoryProjects={allProjects}
        runtimeStatus={{
          initialized: false,
          playing: false,
          sampleStatus: 'ready',
          lastError: null,
          loadedPackCount: 4,
          totalPackCount: 4,
          soundMapVersion: 1,
        }}
        cycleNow={0}
        appMode="make"
        onChangeAppMode={vi.fn()}
        browserOpen={false}
        codeOpen={false}
        metronomeEnabled={false}
        canUndo={false}
        canRedo={false}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        onTogglePlay={vi.fn()}
        onHush={vi.fn()}
        onBpmChange={vi.fn()}
        onProjectKeyChange={vi.fn()}
        onLoopBarsChange={vi.fn()}
        onGridChange={vi.fn()}
        onMasterGainChange={vi.fn()}
        onLoadProject={vi.fn()}
        onExportProject={vi.fn()}
        onImportProject={vi.fn()}
        onToggleBrowser={vi.fn()}
        onToggleCode={vi.fn()}
        onToggleMetronome={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenHelp={vi.fn()}
      />,
    );

    const selectMatch = /<select[^>]*id="transport-project-select"[^>]*>([\s\S]*?)<\/select>/.exec(
      html,
    );
    expect(selectMatch).toBeTruthy();
    const selectInner = selectMatch![1];

    expect(selectInner).toContain('label="Genre Sandboxes"');
    expect(selectInner).toContain('label="Full Examples"');
    expect(selectInner).toContain('label="Scratch"');

    // Walkthrough guides must not appear inside the project selector
    for (const meta of INTRO_SANDBOX_META) {
      expect(selectInner).not.toContain(`value="${meta.id}"`);
    }

    // Start from Scratch must be the very last option in the project selector
    const optionValues = [...selectInner.matchAll(/<option[^>]*value="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(optionValues[optionValues.length - 1]).toBe(BLANK_PROJECT_ID);

    // Separate Guides button is present in the top bar
    expect(html).toContain('aria-label="Guided walkthroughs"');
    expect(html).toContain('>Guides<');
  });
});

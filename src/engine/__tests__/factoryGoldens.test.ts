import { describe, expect, it } from 'vitest';
import { createFactoryProjects } from '../../data/factoryProjects';
import { compileProject } from '../compiler';

const EXPECTED_PROJECT_IDS = [
  'proj_techno_909',
  'proj_sandstorm',
  'proj_house',
  'proj_ukg',
  'proj_jungle',
  'proj_future_bass',
  'proj_idm',
  'proj_init',
];

const factoryProjects = createFactoryProjects();
const snapshotCases = factoryProjects.flatMap((project) =>
  project.snapshots.map((snapshot) => ({
    key: `${project.id}::${snapshot.id}`,
    project,
    snapshot,
  }))
);

function assertValidCompiledOutput(code: string) {
  expect(code.trim().length).toBeGreaterThan(0);
  expect(code).not.toContain('undefined');
  expect(code).not.toContain('NaN');
}

describe('factory project golden compile snapshots', () => {
  it('returns all 8 expected factory projects', () => {
    expect(factoryProjects.map((project) => project.id)).toEqual(EXPECTED_PROJECT_IDS);
  });

  it('gives every full EDM suite project 5 core tracks, 5 sections, and valid songBlocks', () => {
    for (const proj of factoryProjects) {
      if (proj.id === 'proj_init') {
        expect(proj.frames).toHaveLength(4);
        expect(proj.snapshots).toHaveLength(2);
        expect(proj.songBlocks).toHaveLength(2);
        continue;
      }

      expect(proj.frames).toHaveLength(5);
      const roles = proj.frames.map((f) => f.role);
      expect(roles[0]).toBe('drums');
      expect(roles[1]).toBe('bass');
      expect(['chords', 'pad']).toContain(roles[2]);
      expect(['lead', 'arp']).toContain(roles[3]);
      expect(roles[4]).toBe('texture');

      expect(proj.snapshots).toHaveLength(5);
      const snapIds = new Set(proj.snapshots.map((s) => s.id));
      expect(proj.songBlocks?.length).toBeGreaterThanOrEqual(6);
      for (const blk of proj.songBlocks ?? []) {
        expect(snapIds.has(blk.snapshotId)).toBe(true);
      }
      const totalBars = (proj.songBlocks ?? []).reduce((sum, b) => sum + b.bars, 0);
      expect(totalBars).toBe(32);
    }

    const sandstorm = factoryProjects.find((p) => p.id === 'proj_sandstorm')!;
    const sandstormCode = compileProject(sandstorm);
    expect(sandstormCode).toContain('setcpm(34)');
    expect(sandstormCode).toContain('b4 b4 b4 b4 b4 ~ b4 b4 b4 b4 b4 b4 b4 ~ e5 e5 e5 e5 e5 e5 e5 ~ d5 d5 d5 d5 d5 d5 d5 ~ a4 a4');
  });

  it.each(factoryProjects.map((project) => ({ key: project.id, project })))(
    'compiles factory project $key deterministically',
    ({ project }) => {
      const code = compileProject(project);
      assertValidCompiledOutput(code);
      expect(code).toMatchSnapshot();
    }
  );

  it.each(snapshotCases)(
    'compiles factory scene $key deterministically',
    ({ project, snapshot }) => {
      const code = compileProject({
        ...project,
        bpm: snapshot.bpm,
        key: snapshot.key,
        loopBars: snapshot.loopBars,
        grid: snapshot.grid,
        frames: snapshot.frames,
        customCodeOverride: null,
      });
      assertValidCompiledOutput(code);
      expect(code).toMatchSnapshot();
    }
  );
});

import { describe, expect, it } from 'vitest';
import { createFactoryProjects } from '../../data/factoryProjects';
import { compileProject } from '../compiler';
import { applyEdmRecipeToFrames, buildDefaultSongBlocks, generateBassFromChords } from '../edmRecipes';

describe('edmRecipes', () => {
  it('builds default 4-bar SongBlocks for every snapshot', () => {
    const proj = createFactoryProjects().find((p) => p.id === 'proj_techno_909')!;
    const blocks = buildDefaultSongBlocks(proj.snapshots);
    expect(blocks).toHaveLength(proj.snapshots.length);
    for (let i = 0; i < proj.snapshots.length; i++) {
      expect(blocks[i].snapshotId).toBe(proj.snapshots[i].id);
      expect(blocks[i].bars).toBe(4);
    }
  });

  it('applies breakdown recipe non-mutatingly (mutes drums, softens bass, opens space)', () => {
    const proj = createFactoryProjects().find((p) => p.id === 'proj_techno_909')!;
    const origKickMuted = proj.frames[0].muted;
    const origBassLpf = proj.frames.find((f) => f.role === 'bass')!.params.lpf;
    const res = applyEdmRecipeToFrames(proj.frames, 'breakdown', proj.loopBars, proj.grid, proj.key);

    expect(proj.frames[0].muted).toBe(origKickMuted);
    expect(proj.frames.find((f) => f.role === 'bass')!.params.lpf).toBe(origBassLpf);

    expect(res.name).toBe('Breakdown');
    expect(res.frames.filter((f) => f.role === 'drums').every((f) => f.muted)).toBe(true);
    const bass = res.frames.find((f) => f.role === 'bass')!;
    expect(bass.params.lpf).toBeLessThanOrEqual(480);
    const chords = res.frames.find((f) => f.role === 'chords')!;
    expect(chords.params.room).toBeGreaterThanOrEqual(0.58);

    const code = compileProject({ ...proj, frames: res.frames });
    expect(code.length).toBeGreaterThan(0);
  });

  it('applies buildup recipe (adds HPF sweep, drum fast2 every(2), and riser texture if missing)', () => {
    const proj = createFactoryProjects().find((p) => p.id === 'proj_techno_909')!;
    const withoutTexture = proj.frames.filter((f) => f.role !== 'texture');
    const res = applyEdmRecipeToFrames(withoutTexture, 'buildup', proj.loopBars, proj.grid, proj.key);

    expect(res.name).toBe('Buildup');
    const bass = res.frames.find((f) => f.role === 'bass')!;
    expect(bass.params.mods.hpf?.enabled).toBe(true);
    const kick = res.frames.find((f) => f.role === 'drums')!;
    expect(kick.transforms.every).toEqual({ enabled: true, cycles: 2, action: 'fast2' });
    const riser = res.frames.find((f) => f.role === 'texture');
    expect(riser).toBeDefined();
    expect(riser?.name).toBe('Build Riser');

    const code = compileProject({ ...proj, frames: res.frames });
    expect(code).toContain('.hpf(saw.range(160, 2200).slow(4))');
  });

  it('applies dropPeak recipe (unmutes drums/bass, clears HPF sweep, adds sidechain pump)', () => {
    const proj = createFactoryProjects().find((p) => p.id === 'proj_techno_909')!;
    const breakdown = applyEdmRecipeToFrames(proj.frames, 'breakdown', proj.loopBars, proj.grid, proj.key);
    const buildup = applyEdmRecipeToFrames(breakdown.frames, 'buildup', proj.loopBars, proj.grid, proj.key);
    const drop = applyEdmRecipeToFrames(buildup.frames, 'dropPeak', proj.loopBars, proj.grid, proj.key);

    expect(drop.name).toBe('Drop Peak');
    expect(drop.frames.filter((f) => f.role === 'drums').every((f) => !f.muted)).toBe(true);
    const bass = drop.frames.find((f) => f.role === 'bass')!;
    expect(bass.params.mods.hpf).toBeUndefined();
    expect(bass.params.pump).toBeGreaterThanOrEqual(0.45);
    const chords = drop.frames.find((f) => f.role === 'chords')!;
    expect(chords.params.lpf).toBeGreaterThanOrEqual(3600);
    expect(chords.params.pump).toBeGreaterThanOrEqual(0.45);

    const code = compileProject({ ...proj, frames: drop.frames });
    expect(code).toContain('.gain(saw.range(');
  });

  it('generates bass cells locked to chords track roots in notes and degrees modes', () => {
    const proj = createFactoryProjects().find((p) => p.id === 'proj_techno_909')!;
    const chords = proj.frames.find((f) => f.role === 'chords')!;
    const bass = proj.frames.find((f) => f.role === 'bass')!;

    const bass16 = {
      ...bass,
      pitchInput: 'notes' as const,
      octave: 1,
      cells: Array.from({ length: 16 }, (_, i) => ({
        id: `b${i}`,
        notes: [],
        length: 1,
        active: false,
      })),
    };
    const bassNotes = generateBassFromChords(
      bass16,
      {
        ...chords,
        cells: [
          { id: 'c1', notes: ['Cm7'], length: 2, active: true },
          { id: 'c2', notes: [], length: 1, active: false },
          { id: 'c3', notes: ['Abmaj7'], length: 2, active: true },
          { id: 'c4', notes: [], length: 1, active: false },
        ],
      },
      { root: 'C', scale: 'minor' },
    );

    expect(bassNotes).toHaveLength(16);
    expect(bassNotes[0].active).toBe(true);
    expect(bassNotes[0].notes).toEqual(['c1']);
    expect(bassNotes[6].active).toBe(true);
    expect(bassNotes[6].notes).toEqual(['c2']);
    expect(bassNotes[8].notes).toEqual(['ab1']);
    expect(bassNotes[1].active).toBe(false);

    const bassDegrees = generateBassFromChords(
      { ...bass16, pitchInput: 'degrees' },
      {
        ...chords,
        cells: [
          { id: 'c1', notes: ['Cm7'], length: 2, active: true },
          { id: 'c2', notes: ['Fm7'], length: 2, active: true },
        ],
      },
      { root: 'C', scale: 'minor' },
    );
    expect(bassDegrees[0].notes).toEqual(['0']);
    expect(bassDegrees[8].notes).toEqual(['3']);
  });
});
